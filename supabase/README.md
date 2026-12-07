# Supabase

## Overview
This directory houses the Supabase project configuration (`config.toml` for local API, PostgreSQL 17, Realtime, Studio, Inbucket, Storage, and Auth services) and the PostgreSQL/Storage schema migrations for `pendingsystem`.

## Subdirectories & Boundaries
- migrations: [./migrations/README.md](./migrations/README.md) - Chronological SQL migrations defining and evolving operational tables, Better Auth tables, singleton configuration tables, RPC functions, triggers, RLS policies, indexes, realtime publication settings, and the `attachments` storage bucket.
