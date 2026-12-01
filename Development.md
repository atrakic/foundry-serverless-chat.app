# Local development

## Prerequisites

- Node.js 20
- Azure CLI and Azure Developer CLI (`azd`)
- Azure Functions Core Tools v4
- Azure Static Web Apps CLI

Install the JavaScript dependencies and Static Web Apps CLI:

```sh
npm install --prefix api
npm install -g @azure/static-web-apps-cli
```

## Provision Azure infrastructure

Sign in and create/select an azd environment. Skip `azd env new dev` if the environment already exists.

```sh
az login
azd auth login
azd env new dev
az account set --subscription YOUR_SUBSCRIPTION_ID
azd env set "AZURE_SUBSCRIPTION_ID=$(az account show --query id --output tsv)" --environment dev
azd env set AZURE_LOCATION=swedencentral --environment dev
azd env set "AZURE_PRINCIPAL_ID=$(az ad signed-in-user show --query id --output tsv)" --environment dev
azd provision --environment dev
```

Provisioning creates the Foundry account and project, the `gpt-4.1-mini` deployment, and the supporting Functions and Static Web App resources. It provisions the full infrastructure but does not deploy the app code. The subscription must have quota for the model and permissions to create resources and role assignments.

## Run locally

The local API calls the provisioned Foundry project. After provisioning, azd exposes `PROJECT_ENDPOINT` and `MODEL_DEPLOYMENT_NAME` as environment values. The signed-in Azure CLI user must have permission to use agents in that project.

Start the Functions API directly with the installed Core Tools. In terminal 1, from the repository root:

```sh
export PROJECT_ENDPOINT="$(azd env get-value PROJECT_ENDPOINT --environment dev)"
export MODEL_DEPLOYMENT_NAME="$(azd env get-value MODEL_DEPLOYMENT_NAME --environment dev)"
export FUNCTIONS_WORKER_RUNTIME="node"
cd api
func start --port 7071
```

In terminal 2, from the repository root, start the web app and connect it to the running API:

```sh
swa start ./src --api-devserver-url http://localhost:7071
```

Open [http://localhost:4280](http://localhost:4280). The API authenticates with the Azure CLI credentials from `az login`; the Azure Function's managed identity is used only after deployment. Connecting to a running API this way avoids SWA CLI's attempt to download its own Functions Core Tools bundle.
