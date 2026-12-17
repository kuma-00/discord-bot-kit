export {};

/** Run with bun scripts/check-chromium.ts /path/to/chrome-headless-shell */
const executable = Bun.argv[2];
if (!executable) throw new Error("Pass the Chromium executable path");
const bundle = await Bun.build({
    entrypoints: ["packages/transport/src/http.ts"],
    target: "browser",
});
const output = bundle.outputs[0];
if (!bundle.success || !output) throw new AggregateError(bundle.logs);
const page = `<script type="module">
import {HttpClient} from "/http.js";
const schema={"~standard":{version:1,vendor:"test",validate:value=>({value})}};
const contract={id:"test",method:"GET",path:"/data",input:schema,output:schema,error:schema};
for (const options of [{},{fetch:window.fetch}]) {
 const result=await new HttpClient({baseUrl:location.origin,...options}).request(contract,{});
 if(!result.ok||result.data!==42){await fetch("/fail");throw Error("Invalid result");}
}
await fetch("/pass");
</script>`;
let finish: (ok: boolean) => void = () => {};
const outcome = new Promise<boolean>((resolve) => {
    finish = resolve;
});
const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
        switch (new URL(req.url).pathname) {
            case "/":
                return new Response(page, {
                    headers: { "content-type": "text/html" },
                });
            case "/http.js":
                return new Response(output, {
                    headers: { "content-type": "text/javascript" },
                });
            case "/data":
                return Response.json({ ok: true, data: 42 });
            case "/pass":
                finish(true);
                break;
            case "/fail":
                finish(false);
                break;
        }
        return new Response(null, { status: 204 });
    },
});
try {
    const browser = Bun.spawn([
        executable,
        "--headless",
        "--no-first-run",
        "--disable-background-networking",
        server.url.href,
    ]);
    const timer = setTimeout(() => finish(false), 15000);
    try {
        if (!(await Promise.race([outcome, browser.exited.then(() => false)])))
            throw new Error("Chromium fetch check failed");
        console.log("Chromium default and injected fetch passed");
    } finally {
        clearTimeout(timer);
        browser.kill();
        await browser.exited;
    }
} finally {
    server.stop(true);
}
