targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('Name of the the environment which is used to generate a short unique hash used in all resources.')
param environmentName string

@minLength(1)
@description('Primary location for all resources')
param location string
param modelDeploymentName string

@description('The Azure resource group where new resources will be deployed')
param resourceGroupName string = ''
@description('The Open AI resource name. If ommited will be generated')
param openAiName string = ''

param createRoleForUser bool = true
param projectName string = ''

@description('The Open AI resource name. If ommited will be generated')
param principalId string = ''

var aiConfig = loadYamlContent('./ai.yaml')
var configuredDeployments = contains(aiConfig, 'deployments') ? aiConfig.deployments : []
var deployments = [
  for (deployment, index) in configuredDeployments: index == 0
    ? union(deployment, { name: modelDeploymentName })
    : deployment
]
var abbrs = loadJsonContent('./abbreviations.json')
var resourceToken = toLower(uniqueString(subscription().id, environmentName, location))
var tags = { 'azd-env-name': environmentName }
var aiProjectName = !empty(projectName) ? projectName : 'proj-${resourceToken}'
var storageName = 'st${take(resourceToken, 16)}'
var planName = 'plan-${resourceToken}'
var functionAppName = 'func-${resourceToken}'
var staticWebAppName = 'swa-${resourceToken}'

resource rg 'Microsoft.Resources/resourceGroups@2021-04-01' = {
  name: !empty(resourceGroupName) ? resourceGroupName : '${abbrs.resourcesResourceGroups}${environmentName}'
  location: location
  tags: tags
}

module apiIdentity 'core/identity.bicep' = {
  name: 'apiIdentity'
  scope: rg
  params: {
    name: 'id-${resourceToken}'
    location: location
    tags: tags
  }
}

module cognitiveServices 'core/ai/cognitiveservices.bicep' = {
  name: 'cognitiveServices'
  scope: rg
  params: {
    location: location
    tags: tags
    name: !empty(openAiName) ? openAiName : 'aoai-${resourceToken}'
    kind: 'AIServices'
    deployments: deployments
    projectName: aiProjectName
    principalId: apiIdentity.outputs.principalId
  }
}

module hosting 'core/hosting.bicep' = {
  name: 'hosting'
  scope: rg
  params: {
    location: location
    tags: tags
    storageName: storageName
    planName: planName
    functionAppName: functionAppName
    staticWebAppName: staticWebAppName
    identityId: apiIdentity.outputs.id
    projectEndpoint: cognitiveServices.outputs.projectEndpoint
    modelDeploymentName: modelDeploymentName
  }
}

module userRoleDataScientist 'core/security/role.bicep' = if (createRoleForUser) {
  name: 'user-role-data-scientist'
  scope: rg
  params: {
    principalId: principalId
    roleDefinitionId: 'f6c7c914-8db3-469d-8ca1-694a8f32e121'
    principalType: 'User'
  }
}

output AZURE_TENANT_ID string = tenant().tenantId
output AZURE_RESOURCE_GROUP string = rg.name
output AZURE_OPENAI_NAME string = cognitiveServices.outputs.name
output AZURE_OPENAI_ENDPOINT string = cognitiveServices.outputs.endpoints['OpenAI Language Model Instance API']
output PROJECT_ENDPOINT string = cognitiveServices.outputs.projectEndpoint
output MODEL_DEPLOYMENT_NAME string = modelDeploymentName
output AZURE_FUNCTIONS_NAME string = hosting.outputs.functionAppName
output AZURE_STATIC_WEB_APP_NAME string = hosting.outputs.staticWebAppName
