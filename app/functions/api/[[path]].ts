// Pages Function: o Worker de preferências corre no mesmo domínio da app, em /api/*.
import worker, { type Env } from "../../../worker/src/index";

export const onRequest = (ctx: { request: Request; env: Env }) => worker.fetch(ctx.request, ctx.env);
