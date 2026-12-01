import { PlaywrightCrawler } from "crawlee";
import { delay } from "es-toolkit";
import build from "./_build.js";
import { withDefaultPlaywrightCrawlerOptions } from "./misc.js";

const playwrightCrawler = new PlaywrightCrawler(
  withDefaultPlaywrightCrawlerOptions({
    maxRequestRetries: Infinity,
    maxConcurrency: 1,
    preNavigationHooks: [
      async () => {
        await delay(1000);
      },
    ],
    async requestHandler({ request, page, enqueueLinks }) {
      console.log(request);

      await build({
        request,
        page,
      });

      {
        const paginationLinksLocator = page.locator("ul.pagenav li a");

        let href = await paginationLinksLocator
          .nth(request.userData.isFirstCrawl ? 0 : 5)
          .getAttribute("href");

        if (!href && !request.userData.isFirstCrawl)
          href = await paginationLinksLocator.nth(4).getAttribute("href");

        if (href)
          await enqueueLinks({
            urls: [href],
            userData: {
              ...request.userData,
              isFirstCrawl: false,
            },
          });
      }
    },
  }),
);

await playwrightCrawler.run(
  build.requests.map(({ userData, ...rest }) => ({
    userData: {
      ...userData,
      isFirstCrawl: true,
    },
    ...rest,
  })),
);
