import { PlaywrightCrawler } from "crawlee";
import build from "./_build.js";
import { withDefaultPlaywrightCrawlerOptions } from "./misc.js";

await new PlaywrightCrawler(
  withDefaultPlaywrightCrawlerOptions({
    maxRequestRetries: Infinity,
    maxConcurrency: 1,
    async requestHandler({ request, page, enqueueLinks }) {
      console.log(request);

      await build({
        request,
        page,
      });

      {
        const paginationLinksLocator = page.locator(
          build.paginationLinksSelector,
        );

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
).run(
  build.requests.map(({ userData, ...rest }) => ({
    userData: {
      ...userData,
      isFirstCrawl: true,
    },
    ...rest,
  })),
);
