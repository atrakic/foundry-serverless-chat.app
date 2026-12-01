const { app } = require('@azure/functions');
const { DefaultAzureCredential } = require('@azure/identity');
const { AIProjectClient } = require('@azure/ai-projects');

app.http('chat', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'chat',
  handler: async (request, context) => {
    if (request.method === 'OPTIONS') {
      return jsonResponse(204, '');
    }

    try {
      const body = await request.json();
      const message = typeof body.message === 'string' ? body.message.trim() : '';

      if (!message) {
        return jsonResponse(400, { error: 'A message is required.' });
      }

      const projectEndpoint = process.env.PROJECT_ENDPOINT;
      const deployment = process.env.MODEL_DEPLOYMENT_NAME || 'gpt-4.1-mini';

      if (!projectEndpoint) {
        return jsonResponse(500, { error: 'PROJECT_ENDPOINT is not configured.' });
      }

      const client = new AIProjectClient(projectEndpoint, new DefaultAzureCredential());
      const agent = await client.agents.createAgent(deployment, {
        name: `web-agent-${Date.now()}`,
        instructions: 'You are a concise, helpful AI assistant.'
      });

      try {
        const thread = await client.agents.threads.create();
        await client.agents.messages.create(thread.id, 'user', message);
        let run = await client.agents.runs.create(thread.id, agent.id);

        while (['queued', 'in_progress', 'requires_action'].includes(run.status)) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          run = await client.agents.runs.get(thread.id, run.id);
        }

        if (run.status !== 'completed') {
          context.warn(`Agent run ended with status ${run.status}`);
          return jsonResponse(502, { error: `Agent run failed with status ${run.status}.` });
        }

        const messages = await client.agents.messages.list(thread.id);
        const assistantMessage = await findAssistantMessage(messages);
        const text = assistantMessage
          ? assistantMessage.content
              .filter(content => content.type === 'text')
              .map(content => content.text?.value || '')
              .join('')
          : '';

        return jsonResponse(200, {
          message: text || 'The agent did not return a response.'
        });
      } finally {
        await client.agents.deleteAgent(agent.id);
      }
    } catch (error) {
      context.error(error);
      return jsonResponse(500, { error: 'The AI request could not be completed.' });
    }
  }
});

async function findAssistantMessage(messages) {
  for await (const message of messages) {
    if (message.role === 'assistant') {
      return message;
    }
  }
  return null;
}

function jsonResponse(status, body) {
  return {
    status,
    jsonBody: typeof body === 'object' ? body : undefined,
    body: typeof body === 'string' ? body : undefined,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    }
  };
}
