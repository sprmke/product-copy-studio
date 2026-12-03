# PRODUCT.md

## Who it is for

A merchandising or content team that wants an LLM to draft product copy without publishing anything the catalogue cannot back up.

## The job

Turn structured product data into an SEO title and a description in the brand voice, and give every draft a clear verdict: accepted, or rejected with the reason a person can act on.

## Brand voice (from the brief)

Friendly, practical and honest. Short sentences. No promotional exaggeration (for example "revolutionary" or "best ever"). Never make claims that the product data does not support.

How we turned that into checks:

| Brief                      | Check                                                                          |
| -------------------------- | ------------------------------------------------------------------------------ |
| SEO title ≤ 60 characters  | `seo_title_length` (graphemes, so "é" counts once)                             |
| Description 80–150 words   | `description_word_count`                                                       |
| Short sentences            | `sentence_length`: no sentence over 20 words                                   |
| No exaggeration            | `no_hype`, `no_superlatives`, `exclamation_limit` (1)                          |
| Honest                     | `no_testimonials`, `no_meta_text`                                              |
| Only claims the data backs | `no_pricing`, `numbers_grounded`, `claims_grounded`, plus the AI `claim_audit` |

## What "good" looks like

- Every product ends accepted or rejected. Nothing is silently dropped.
- A rejection names the exact words and the rule, so the next draft (or a person) can fix it.
- Thin data produces a rejection asking for more data, never invented detail.
