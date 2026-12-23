# Source policy

The manifest in backend/app/sources.json links to the source pages and contains original short teaching notes for offline search. Cloud ingestion extracts the published HTML separately. It preserves attribution by page, section, technology and version. Rolling means the upstream site changes in place. Check the following notices before refreshing or distributing any materials.

* [Python Software Foundation](https://docs.python.org/3.13/license.html) · PSF 2 with separate terms for examples
* [PostgreSQL Global Development Group](https://www.postgresql.org/about/licence/) · PostgreSQL License
* [Git contributors](https://github.com/git/git/blob/master/COPYING) · GPL v2
* [Docker Docs](https://github.com/docker/docs/blob/main/LICENSE) · Apache 2.0

Keep full chunks private. Do not publish scraped text or vector dumps. Respect applicable terms, notices, permissions for sending content to embedding providers, and site policies. The indexer uses a fixed allowlist, robots.txt and paced requests. It stops on denial, redirects or unexpected content. Update the manifest after reviewing a changed URL. For content or model changes build a new collection, evaluate it and switch the API setting. Resume the same collection only for interrupted runs on the same corpus.
