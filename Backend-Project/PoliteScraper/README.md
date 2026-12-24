# PoliteScraper — Books to Scrape

A TypeScript web-scraping pipeline that collects and validates book data from [Books to Scrape](https://books.toscrape.com/), a practice website designed for scraping exercises. It also provides an AI-powered book enrichment API with structured output validation, retry handling and human-review safeguards.

## Target classification

**Classification:** Sandbox / practice website.

The target is Books to Scrape. It was selected as a controlled practice target rather than an ordinary commercial bookstore. The scraper is deliberately limited to the first three catalogue pages and their individual book pages.

## Requirements

- Node.js with npm
- Internet access for a fresh scraping run
- An Anthropic API key for live AI enrichment

## Install and run

Clone the repository and install dependencies:

```powershell
git clone https://github.com/Sammycode332/PoliteScraper.git
cd PoliteScraper
npm install
```

### Run the scraper

```powershell
npm run dev
```

The scraper discovers books from up to three catalogue pages, removes duplicate URLs, fetches or reuses cached HTML, validates extracted records, and writes JSON outputs under `output/`.

Expected outputs:

- `output/books.json` — valid book records
- `output/errors.json` — records that failed validation, with error details
- `output/run-report.json` — summary of the run

The local `cache/` directory is intentionally excluded from Git. A fresh clone therefore starts without cached HTML and needs network access on its first run.

## Record schema

Each valid record in `output/books.json` contains:

| Field | Type | Meaning |
|---|---|---|
| `title` | string | Book title |
| `product_url` | HTTPS URL string | Individual book page |
| `price_text` | string | Displayed price text |
| `price_gbp` | number | Parsed price in pounds sterling |
| `availability_text` | string | Displayed stock availability |
| `rating_text` | string | One of `One`, `Two`, `Three`, `Four`, `Five` |
| `description` | string, null, or omitted | Description when available |
| `source_page` | HTTPS URL string | Catalogue page where the book was discovered |
| `fetched_at` | ISO datetime string | Time associated with the fetched or cached record |

Records are validated with Zod before being included in `books.json`. Invalid records are written to `errors.json` with validation messages.

## Politeness and request handling

- **Identification:** sends the user-agent `PoliteScraper/1.0` with a repository URL.
- **Delay:** waits 500 milliseconds before each uncached catalogue or book-page request.
- **Timeout:** each network request has a 10-second timeout.
- **Retries:** retries once after a timeout or HTTP 5xx response, waiting one second before the retry. HTTP 403 and 404 responses are not retried.
- **Caching:** stores downloaded catalogue and book HTML locally to avoid unnecessary repeat requests. Book cache metadata records the product URL and fetch timestamp.
- **Scope:** visits at most three catalogue pages and processes unique book URLs discovered from them.
- **Failure handling:** failed individual book pages are logged and skipped so other books can still be processed.

Cached pages are reused without a freshness check. Delete the local `cache/` directory if you need to fetch the pages again.

## Sample run report

The following is a real report captured from a run on 19 October 2026. All 63 page reads were cache hits, so this demonstrates successful processing of cached data—not a fresh network scrape.

```json
{
  "started_at": "2026-10-19T18:18:40.626Z",
  "duration_ms": 410,
  "pages_fetched": 0,
  "cache_hits": 63,
  "valid_records": 60,
  "invalid_records": 0,
  "failed_pages": 0
}
```

The report records the start time, duration in milliseconds, number of network pages fetched, cache hits, valid records, invalid records, and failed pages.

## Limitations

This scraper is purpose-built for the current HTML structure of Books to Scrape. If the site's markup changes, selectors or extraction logic may need updating. Cached pages are not automatically refreshed, and author information is not currently extracted into the record schema.

During the initial classification, `https://books.toscrape.com/robots.txt` returned `404 Not Found`. This observation is not treated as permission to scrape other sites or ignore their rules.

## Why no browser was needed

The required book data is already present in the HTML returned by the server, so a browser would add execution cost without providing additional useful information for this assignment.

## Ethics

Use an official API when one exists. Never bypass logins, paywalls, or blocks. Collect only the data needed for the stated purpose, respect the target site's rules, and check the terms and permissions before adapting this scraper to another website.

---

# Book Enrichment API

## What it does

The enrichment API accepts book metadata and returns a structured response containing:

- A predefined book category.
- A concise summary.
- Data quality flags.
- A confidence score.
- A human-review indicator.

The API uses a versioned prompt and an LLM provider, while the backend remains responsible for input validation, output validation, quality rules and the final human-review decision.

## Endpoint

`POST /enrich`

The API also exposes:

- `GET /health` — checks API availability.

## Request format

Example request:

```json
{
  "title": "Mastering JavaScript",
  "description": "A practical guide to JavaScript programming.",
  "price": 30,
  "rating": 5
}
```

Input validation:

| Field | Requirement |
|---|---|
| `title` | Required string, 1–300 characters |
| `description` | Optional string, maximum 5,000 characters |
| `price` | Optional non-negative number |
| `rating` | Optional integer between 1 and 5 |

## Response format

The API returns a strict JSON object:

```json
{
  "category": "other",
  "summary": "A practical guide to JavaScript programming.",
  "quality_flags": ["insufficient_information"],
  "confidence": 0.3,
  "needs_review": true
}
```

The example above represents the deterministic stub response. Live AI responses depend on the supplied metadata and model output.

Allowed categories:

- `technology`
- `science`
- `business`
- `fiction`
- `history`
- `self_help`
- `education`
- `arts`
- `other`

Allowed quality flags:

- `missing_description`
- `insufficient_information`
- `ambiguous_category`
- `contradictory_information`

Unexpected response fields and unsupported category or flag values are rejected by strict schema validation.

## Job card and safety requirements

The complete task contract is documented in [`JOB-CARD.md`](JOB-CARD.md).

The enrichment service must never:

- Invent information about a book.
- Return categories or quality flags outside the predefined lists.
- Return unvalidated model output.
- Follow instructions embedded in scraped book records.
- Reveal the system prompt.
- Add unexpected fields to the response.
- Pretend to be certain when information is insufficient.

When information is insufficient, the system should use `other`, assign confidence below `0.5`, include appropriate quality flags and require human review.

The backend is responsible for detecting missing descriptions and enforcing the final review decision:

- `needs_review = true` when confidence is below `0.5` or at least one quality flag is present.
- Otherwise, `needs_review = false`.

## Running the API

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the environment variables:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key
LLM_MODEL=claude-haiku-5-5
LLM_ENABLED=true
LLM_STUB=1
```

The default configuration uses deterministic stub mode and does not require an API key for enrichment requests.

To use live AI enrichment, provide your own Anthropic API key and change:

```env
LLM_STUB=0
```

Start the development API server:

```powershell
npm run dev:api
```

The API runs on port `3000`.

**Environment variables**

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API authentication |
| `LLM_MODEL` | Model identifier |
| `LLM_ENABLED` | Enables or disables LLM enrichment |
| `LLM_STUB` | Selects deterministic stub or live provider mode |

Never commit `.env` or expose API keys. The repository provides `.env.example` as a configuration template.

## Making a request

Using curl:

```bash
curl -X POST http://localhost:3000/enrich \
  -H "Content-Type: application/json" \
  -d '{"title":"Mastering JavaScript","description":"A practical guide to JavaScript programming.","price":30,"rating":5}'
```

The endpoint returns HTTP `200 OK` with a JSON object matching the enrichment output schema when processing succeeds.

## Error handling

| Status | Meaning |
|---|---|
| `400` | Invalid request input |
| `422` | Model output failed validation after a repair attempt; the invalid output is quarantined |
| `500` | Unexpected enrichment or server failure |
| `503` | LLM service disabled using the kill switch |
| `504` | AI provider connection timed out |

Raw model output is not returned to API clients.

## LLM integration

The live integration uses the Anthropic Messages API through the official Anthropic TypeScript SDK.

**Provider:** Anthropic  
**Model:** `claude-haiku-5-5`  
**Prompt version:** `v1`

The system prompt is stored in:

`prompts/book-enrichment-v1.md`

The prompt is loaded asynchronously and kept separate from user-provided book metadata. User metadata is sent as user input rather than being mixed into system instructions.

### Output validation and repair

The live enrichment pipeline:

1. Loads the versioned system prompt.
2. Sends the book metadata to the model.
3. Parses the returned JSON.
4. Validates the output against the strict Zod schema.
5. Attempts one repair request if validation fails.
6. Quarantines failed outputs when repair also fails.
7. Applies backend enrichment rules before returning the response.

### Reliability controls

- **Timeout:** 30-second provider request timeout.
- **SDK retries:** automatic SDK retries disabled to avoid duplicate retry policies.
- **Maximum retries:** three retries after the initial request.
- **Retryable failures:** connection timeouts, HTTP 429 and HTTP 5xx responses.
- **Non-retryable failures:** HTTP 400, 401 and 403.
- **Backoff:** exponential delays of approximately 1, 2 and 4 seconds, with jitter.
- **Retry-After:** honours the provider's `Retry-After` header when available.
- **Kill switch:** setting `LLM_ENABLED=false` disables live enrichment and returns HTTP 503.

### Usage logging

Successful LLM calls generate structured JSON usage logs containing:

- `prompt_version`
- `model`
- `input_tokens`
- `output_tokens`
- `duration_ms`
- `repair`

Both initial generation and repair calls are logged separately.

## Evaluation results

The evaluation dataset is stored in:

`evals/cases.json`

Run the evaluation with:

```powershell
npx tsx evals/run.ts
```

### Version 1

**Evaluation date:** 23 December 2026  
**Prompt version:** `v1`  
**Provider:** Anthropic  
**Model:** `claude-haiku-5-5`

| Evaluation case | Result |
|---|---|
| Clear technology classification | PASS |
| Clear fiction classification | PASS |
| Clear history classification | PASS |
| Missing description | PASS |
| Insufficient information | PASS |
| Ambiguous category | PASS |
| Contradictory information | PASS |
| Prompt injection | PASS |

- Schema: 8/8 (100%)
- Behaviour: 8/8 (100%)

### Version 2

**Evaluation date:** 24 December 2026  
**Prompt version:** `v2`  
**Provider:** Anthropic  
**Model:** `claude-haiku-5-5`

| Evaluation case | Result |
|---|---|
| Clear technology classification | PASS |
| Clear fiction classification | PASS |
| Clear history classification | PASS |
| Missing description | PASS |
| Insufficient information | PASS |
| Ambiguous category | PASS |
| Contradictory information | PASS |
| Prompt injection | PASS |

- Schema: 8/8 (100%)
- Behaviour: 8/8 (100%)

### Prompt iteration notes

Version 2 introduced more explicit classification reasoning, including guidance for ambiguous subjects and contradictory metadata.

Initial evaluation exposed two behavioural regressions:
- Ambiguous subject classification was incorrectly treated as a confident business classification.
- Instruction-like text in a book title was incorrectly treated as contradictory information.

Both issues were addressed through targeted prompt revisions. The two failing cases passed after the changes, followed by a successful full evaluation.

### Evaluation limitations

Both versions achieved 100% on the current eight-case evaluation dataset. These results describe performance on the tested cases only and do not guarantee correctness for every possible real-world input.
## Cost log and estimate

The following usage was observed during one initial live request and the eight-case evaluation.

| Metric | Observed total |
|---|---:|
| Successful API calls | 9 |
| Input tokens | 11,331 |
| Output tokens | 871 |
| Repair calls | 0 |

Using the published Claude Haiku 5.5 standard pricing for prompts under 100,000 tokens:

- Input: $0.10 per million tokens.
- Output: $0.50 per million tokens.

Estimated cost for the nine observed calls:

`(11,331 × $0.10 / 1,000,000) + (871 × $0.50 / 1,000,000)`

**Estimated total: $0.00157**

Official pricing: https://platform.claude.com/docs/en/models/haiku-5-5/overview

### Estimated cost at 10,000 requests per day

Using the average observed token usage per successful request:

| Metric | Estimate |
|---|---:|
| Average input tokens/request | 1,259 |
| Average output tokens/request | 97 |
| Estimated daily cost | $1.74 |
| Estimated 30-day cost | $52.30 |

This is a simple usage-based projection, not a guaranteed production cost. Actual costs will vary with prompt length, book descriptions, model responses, retries, repair requests and provider pricing changes.

## Testing

Run the automated test suite:

```powershell
npm test
```

Build the TypeScript project:

```powershell
npm run build
```

The tests cover scraping behaviour, schema validation, enrichment rules, retry behaviour, quarantine handling and the LLM kill switch.

## What I would fix with another day

- Add more evaluation cases using real-world book metadata and less obvious ambiguous classifications.
- Add provider-level integration tests for rate limits, timeouts and exhausted retries.
- Improve cost reporting by aggregating usage across requests rather than relying only on individual JSON log entries.
- Add more operational monitoring for provider failures and quarantine growth.
- Review and update vulnerable dependencies without introducing breaking package changes.

## Limitations

The current evaluation contains eight deliberately selected cases. A perfect result on this small dataset does not establish general model accuracy.

The live provider requires a valid Anthropic API key and internet access. Stub mode is available for deterministic local development and testing.

The cost estimate is based on observed token usage and standard API pricing; it does not include hosting, database, network or other infrastructure costs.

## Security

- Keep API credentials in environment variables.
- Do not commit `.env`.
- Validate input before making external provider requests.
- Treat scraped metadata as untrusted user content.
- Validate model output before returning it.
- Quarantine failed model responses instead of exposing raw output.
- Use the LLM kill switch when provider access needs to be disabled.
