using './main.bicep'

param environmentName = readEnvironmentVariable('AZURE_ENV_NAME', 'MY_ENV')
param resourceGroupName = readEnvironmentVariable('AZURE_RESOURCE_GROUP', '')
param location = readEnvironmentVariable('AZURE_LOCATION')

//https://learn.microsoft.com/en-us/azure/foundry-classic/agents/concepts/model-region-support?tabs=global-standard
param modelDeploymentName = readEnvironmentVariable('MODEL_DEPLOYMENT_NAME', 'gpt-4.1-mini')

param principalId = readEnvironmentVariable('AZURE_PRINCIPAL_ID', '')
param openAiName = readEnvironmentVariable('AZURE_OPENAI_NAME', '')
param createRoleForUser = bool(readEnvironmentVariable('CREATE_ROLE_FOR_USER', 'true'))
