// Stands in for Open-Meteo, so the browser tests never call the live service.
import { createServer } from "node:http";
import { forecast, pune, springfields } from "../fixtures.ts";

const slowtown = { results: [{ id: 9, name: "Slowtown", latitude: 1, longitude: 1, country: "Testland" }] };
let flakyCalls = 0;

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const send = (body: unknown, status = 200) => {
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  };
  if (url.pathname === "/forecast") return send(forecast);

  switch (url.searchParams.get("name")) {
    case "Pune":
      return send(pune);
    case "Springfield":
      return send(springfields);
    case "Slowtown":
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return send(slowtown);
    case "Flaky":
      flakyCalls += 1;
      return flakyCalls % 2 === 1 ? send({ error: true, reason: "raw provider detail" }, 500) : send(pune);
    default:
      return send({});
  }
}).listen(Number(process.argv[2]));
