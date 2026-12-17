import {
    type ApiKeyAuthOptions,
    accessFailureResponse,
    authenticateApiKey,
    type BackendLogger,
    executeRoute,
    healthResponse,
    mapBackendError,
    type RouteDefinition,
    type SseEventBroker,
} from "@kuma-00/bot-kit-backend";
import type {
    AccessFailure,
    StandardSchemaV1,
} from "@kuma-00/bot-kit-contracts";
import { Elysia } from "elysia";

type AnyRouteDefinition = RouteDefinition<
    StandardSchemaV1,
    StandardSchemaV1,
    StandardSchemaV1
>;

/** Consumer-owned SSE response factory; authenticate and authorize before subscribing. */
export type SseResponseFactory = (context: {
    readonly request: Request;
    readonly params: Readonly<Record<string, string>>;
}) => Response | AccessFailure | Promise<Response | AccessFailure>;

/** Consumer access check limited to standard 401/403 failures; it does not inject route context. */
export type AccessCheck = (context: {
    readonly request: Request;
    readonly params: Readonly<Record<string, string>>;
}) => AccessFailure | undefined | Promise<AccessFailure | undefined>;

/** Per-request identity or a standard denial. */
export type AuthenticationResult<T> = { readonly auth: T } | AccessFailure;
type Authenticate<T> = (
    context: Parameters<AccessCheck>[0],
) => AuthenticationResult<T> | Promise<AuthenticationResult<T>>;
type AuthRoute<T> = {
    readonly contract: AnyRouteDefinition["contract"];
    handler(
        context: Parameters<AnyRouteDefinition["handler"]>[0] & {
            readonly auth: T;
        },
    ): ReturnType<AnyRouteDefinition["handler"]>;
};
interface AppOptions<T> {
    readonly service: string;
    readonly routes?: ReadonlyArray<AuthRoute<T>>;
    readonly apiKey?: ApiKeyAuthOptions;
    readonly healthPath?: string;
    /** Runs after API-key authentication, before HTTP execution or SSE subscription. */
    readonly authorize?: AccessCheck;
    readonly sse?: { readonly path: string } & (
        | { readonly broker: SseEventBroker; readonly responseFactory?: never }
        | {
              readonly responseFactory: (
                  context: Parameters<SseResponseFactory>[0] & {
                      readonly auth: T;
                  },
              ) => ReturnType<SseResponseFactory>;
              readonly broker?: never;
          }
    );
    readonly logger?: BackendLogger;
}

/** Options for the original unauthenticated or access-check adapter. */
export interface CreateElysiaAppOptions
    extends Omit<AppOptions<undefined>, "routes" | "sse"> {
    readonly routes?: readonly AnyRouteDefinition[];
    readonly sse?: { readonly path: string } & (
        | { readonly broker: SseEventBroker; readonly responseFactory?: never }
        | {
              readonly responseFactory: SseResponseFactory;
              readonly broker?: never;
          }
    );
}
/** Require authentication for all configured HTTP and SSE endpoints except health. */
export interface AuthenticatedAppOptions<T> extends AppOptions<T> {
    readonly authenticate: Authenticate<T>;
}
/** Create an app with request-local typed identity. */
export function createAuthenticatedElysiaApp<T>(
    options: AuthenticatedAppOptions<T>,
): Elysia {
    return buildApp(options, options.authenticate);
}
/** Creates an Elysia application backed by framework-neutral route definitions. */
export function createElysiaApp(options: CreateElysiaAppOptions): Elysia {
    const { routes, sse, ...rest } = options;
    return buildApp<undefined>(
        {
            ...rest,
            ...(sse === undefined
                ? {}
                : {
                      sse: sse.responseFactory
                          ? {
                                path: sse.path,
                                responseFactory: ({ request, params }) =>
                                    sse.responseFactory({ request, params }),
                            }
                          : sse,
                  }),
            routes: (routes ?? []).map(({ contract, handler }) => ({
                contract,
                handler: ({ request, input, params }) =>
                    handler({ request, input, params }),
            })),
        },
        () => ({ auth: undefined }),
    );
}
function buildApp<T>(
    options: AppOptions<T>,
    authenticate: Authenticate<T>,
): Elysia {
    const app = new Elysia();
    async function check(
        request: Request,
        params: Readonly<Record<string, string>>,
    ): Promise<AuthenticationResult<T>> {
        if (options.apiKey) {
            const failure = authenticateApiKey(request, options.apiKey);
            if (failure) return failure;
        }
        const denied = await options.authorize?.({ request, params });
        return denied ?? authenticate({ request, params });
    }
    app.get(options.healthPath ?? "/healthz", () =>
        healthResponse(options.service),
    );

    for (const definition of options.routes ?? []) {
        app.route(
            definition.contract.method,
            definition.contract.path,
            async ({ request, body, query, params }) => {
                let identity: AuthenticationResult<T>;
                try {
                    identity = await check(request, params);
                    if (!("auth" in identity))
                        return accessFailureResponse(identity);
                } catch (error) {
                    return mapBackendError(error, options.logger);
                }
                const { auth } = identity;
                return executeRoute(
                    {
                        contract: definition.contract,
                        handler: (context) =>
                            definition.handler({ ...context, auth }),
                    },
                    request,
                    definition.contract.requestBody?.encoding ===
                        "multipart/form-data"
                        ? { params, query }
                        : { params, query, body },
                    params,
                    options.logger,
                );
            },
            definition.contract.requestBody?.encoding === "multipart/form-data"
                ? { parse: "none" }
                : undefined,
        );
    }

    if (options.sse) {
        const sse = options.sse;
        app.get(sse.path, async ({ request, params }) => {
            try {
                const identity = await check(request, params);
                if (!("auth" in identity))
                    return accessFailureResponse(identity);
                if (sse.responseFactory) {
                    const result = await sse.responseFactory({
                        auth: identity.auth,
                        request,
                        params,
                    });
                    return result instanceof Response
                        ? result
                        : accessFailureResponse(result);
                }
                return sse.broker.response(request.signal);
            } catch (error) {
                return mapBackendError(error, options.logger);
            }
        });
    }
    return app;
}
