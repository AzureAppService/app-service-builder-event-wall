# Northstar Live — standalone event wall

Build a live event wall for a fictional Northstar Community Summit with [Azure App Service Builder](https://builder.appservice.azure.com/docs/). Attendees post a short message or reaction, and other open browsers see it without refreshing.

The static frontend is served at `/`; the Node.js API uses Server-Sent Events (SSE) at `/api/events`. This version needs no external service. **It works within one running API instance:** don't enable multi-replica scaling. Posts are not durable and are not replayed after a refresh, disconnect, scale-to-zero, or restart. The browser keeps only its latest 40 posts. For cross-instance delivery, use the [Azure Web PubSub version](https://github.com/AzureAppService/app-service-builder-event-wall-webpubsub).

![Northstar Live wall with a note and an applause reaction in the standalone feed](docs/thumbnail.png)

## Run locally

Install Git and Node.js 24, then run:

```bash
git clone https://github.com/AzureAppService/app-service-builder-event-wall.git
cd app-service-builder-event-wall
npm --prefix api ci
npm --prefix api run dev
```

Open `http://127.0.0.1:3000` in two windows. Wait for **Live · Standalone**, then post a fictional message or reaction from either window. Confirm both show the new post once. Run `npm --prefix api test` to check two independent SSE subscribers and input handling.

## Deploy to App Service Builder

Use a development/test subscription, an empty dedicated resource group in a [supported region](https://builder.appservice.azure.com/docs/resources/regions/), and permission to create Builder apps. Use only synthetic content; if preview visitor authentication is required, sign in with a permitted account in both windows.

### Azure portal and Builder Portal

1. Fork the sample. In the [Builder Portal](https://builder.appservice.azure.com/), select **Create > Let Builder handle it**, authorize the Builder GitHub App for the fork, and choose the fork and branch. Use the repository root.
2. Select your test subscription, resource group, and region. Select **Create and deploy**, then wait for the deployment in **Versions**.
3. Keep the API's autoscaling off in **Scaling** (the preview default is zero to one replica). Open the runtime URL in **Overview**.

### Builder CLI

Use Bash, Azure CLI, and [Builder CLI](https://builder.appservice.azure.com/docs/quickstarts/builder-cli/). Sign in to both CLIs to the test tenant. Run from the repository root:

```bash
sub='<test subscription ID>'
rg='<new dedicated resource group>'
region=westus2
app='<unique Builder app name>'

az group create --subscription "$sub" --name "$rg" --location "$region"
builder manifest validate --json
builder app create --subscription "$sub" --resource-group "$rg" --name "$app" --location "$region" --json
builder app deploy --subscription "$sub" --resource-group "$rg" --name "$app" --source .
builder app show --subscription "$sub" --resource-group "$rg" --name "$app" --json
```

For ZIP source, create an archive from committed files with `git archive --format=zip --output=../event-wall.zip HEAD`, then replace `--source .` with `--source-archive ../event-wall.zip --manifest ./builder.yaml`. The separate manifest must match the one at the ZIP root byte for byte. See [ZIP-source deployment](https://builder.appservice.azure.com/docs/guides/deploy-zip-source/).

## Verify the deployed wall

Open the runtime URL (`properties.runtime.url` in CLI output) in two browser windows. Both should show **Live · Standalone**. Post a note in one window and a reaction in the other. Confirm each appears once in both windows without reloading. `/api/health` proves the process is reachable, not that SSE works. If **Reconnecting** persists, inspect `/api/events` in browser network tools: a live request should return `200` and `text/event-stream` without finishing. Idle Builder replicas may sleep even with open streams.

The API limits posts to 240 characters and names to 24, accepts four predefined reactions, and applies a basic shared per-process rate limit. It does not provide moderation or identify authors; use [visitor authentication](https://builder.appservice.azure.com/docs/guides/authentication/) to limit audience access and add moderation and authorization before any real event.

## Clean up resources

Delete the sample app in the Builder Portal, or run `builder app delete --subscription "$sub" --resource-group "$rg" --name "$app"`. Delete the resource group only if you created it for this tutorial and it contains nothing else you need.
