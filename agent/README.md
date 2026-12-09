## Quick Setup

Botanix supplier exploration agent. Requires **Node.js 24+**.

From this directory, install once and run:

```sh
npm run init-setup
npm run dev
```

The default uses your **ChatGPT subscription**. In Eve, enter `/login` and select **ChatGPT Subscription**.

## Troubleshooting

- **Setup or browser issues:** run `npm run doctor`.
- **Another subscription or API key:** ask your coding agent to adapt [model selection](model.mjs), [provider configuration](model-config.mjs), and [setup prompts](scripts/setup-prompt.mjs) for your provider. Connect its authentication and model; setting an API key alone does not switch the default.
