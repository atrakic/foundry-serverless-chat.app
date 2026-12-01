# Azure AI Foundry Chat App

A small web chat app backed by an Azure Functions API. The API sends messages to an Azure AI Foundry Agent using managed identity, so the browser never needs Azure credentials or an AI API key.

## Architecture

```mermaid
flowchart TD
  Browser["Browser"] --> Web["Azure Static Web App"]
  Web -->|POST /api/chat| Api["Azure Functions API"]
  Api -->|authenticates as| Identity["User-assigned managed identity"]
  Api -->|fetches recent AI articles| Feeds["OpenAI, Google DeepMind, Hugging Face, Microsoft Research"]

  subgraph Foundry["Azure AI Foundry"]
    Project["Foundry project"] --> Agent["Agent with AI trends function"] --> Model["gpt-4.1-mini"]
  end

  Identity -->|authorized access| Project
  Agent -->|requests live trend data| Api
```

## Features

- Simple static chat interface.
- `POST /api/chat` endpoint powered by an Azure AI Foundry Agent.
- A custom `get_latest_ai_trends` function that retrieves recent article titles and links from public AI research and company RSS feeds when asked about current trends.
- Infrastructure as code for the Functions API, Static Web App, managed identity, Foundry project, and `gpt-4.1-mini` model deployment.
- Azure Developer CLI (`azd`) deployment configuration.

## How to use the assistant

Enter a question and select **Send**. To explicitly get recent AI headlines, type `/trends` or `/trends agents` to filter by topic.

## Deploy

You need the [Azure Developer CLI](https://learn.microsoft.com/azure/developer/azure-developer-cli/install-azd), Azure CLI, and an Azure subscription with permission to create resources and role assignments. The configured model must be available in the selected region and have sufficient quota.

1. Sign in:

   ```sh
   az login
   azd auth login
   ```

2. Create and select an azd environment:

   ```sh
   azd env new dev
   azd env set AZURE_SUBSCRIPTION_ID <your-subscription-id>
   azd env set AZURE_PRINCIPAL_ID "$(az ad signed-in-user show --query id --output tsv)"
   ```

   Set the region in the azd environment before deploying (replace `swedencentral` with your preferred region):

   ```sh
   azd env set AZURE_LOCATION swedencentral
   ```

   azd uses the region saved in its environment; a shell prefix such as `AZURE_LOCATION=swedencentral azd up` might not override an existing saved value.

3. Provision and deploy the app:

   ```sh
   azd up
   ```

`azd` provisions the infrastructure and deploys both services. Follow its output for the Static Web App URL.

To remove the resources created for the selected environment:

```sh
azd down --force --purge
```

This deletes the environment's Azure resources.
