# olog-aws-vault

Use Amazon Bedrock from Pi or Claude Code in an olog workflow. This extension exports a `bedrock` harness login. The olog daemon's built-in `awsVault` provider runs `aws-vault` and refreshes the credentials. The extension doesn't start another credentials server or install anything into Pi or Claude Code.

[Follow the olog setup guide](https://javrasya.github.io/olog/guides/amazon-bedrock/) for a copyable workflow config, a check that doesn't call Bedrock, and separate launch commands for Pi and Claude Code.

## Install

You need an olog version with `harnessLogin` and `awsVault`, and an `aws-vault` executable on the daemon's `PATH`. Use an AWS profile limited to the required Bedrock model calls.

```sh
olog extension install javrasya/olog-aws-vault
olog extension ls
```

Look for `olog-aws-vault` in the `running` state with `login bedrock` beneath it. For a local checkout, run `olog extension install .` from this repository instead. No `npm install` is required. olog supplies `@olog/sdk` when it loads the extension.

## Configure a workflow

Add the login to `.olog/workflows/<workflow>/config.ts`. Replace `example` with the workflow name, `models` with your profile, and `eu-north-1` with your Bedrock source region.

```ts
import { Agent } from '@olog/core'
import { awsVault, config } from '@olog/sdk'
import { bedrock } from 'olog-aws-vault'

export default config('example').harnessLogin(
  Agent.all(),
  bedrock({ credentials: awsVault({ profile: 'models' }), region: 'eu-north-1' }),
)
```

`Agent.all()` includes the Operator and its standby on olog versions supporting Operator logins. Use `Agent.of(...)` or `Agent.where({ role: ... })` to limit the login to specific workflow agents instead. Installing the extension alone grants no session credentials. `bedrockLogin` is an alias of `bedrock` for older configs.

If migrating from `olog-fixture-aws-vault`, install this extension first, change the import to `olog-aws-vault`, and verify with `olog describe <workflow>`. Once no configs depend on the fixture, run `olog extension uninstall olog-fixture-aws-vault`.

## What the login changes

The selected session gets `AWS_REGION`, `AWS_CONTAINER_CREDENTIALS_FULL_URI` and `AWS_CONTAINER_AUTHORIZATION_TOKEN`. Treat the endpoint and token as credentials: the session's tools can use them too. For a sandboxed agent, olog opens the credential endpoint and the region's Bedrock runtime host, not the user's AWS files or keychain.

Choose a Bedrock model in the harness separately. For Pi, use `amazon-bedrock/<model-id>` or a provider that honors AWS container credentials. For Claude Code, enable Bedrock in the harness. A separate refresh plugin, explicit access keys or an AWS profile can override the container credential chain or cause extra prompts. This extension does not disable other plugins.

## Development

Run `npm test` with Node.js 24+ and `olog` on your `PATH`. The test uses a temporary home and workspace, installs this checkout, and checks both harness configs without making a model call or requesting AWS credentials.
