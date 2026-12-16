# olog-aws-vault

Use Amazon Bedrock from Pi or Claude Code in an olog workflow. This extension exports a `bedrock` harness login. The olog daemon's built-in `awsVault` provider runs `aws-vault export` and supplies temporary credentials like `aws-vault exec`. The extension doesn't start another credentials server or install anything into Pi or Claude Code.

[Follow the olog setup guide](https://javrasya.github.io/olog/guides/amazon-bedrock/) for a copyable workflow config, a check that doesn't call Bedrock, and separate launch commands for Pi and Claude Code.

## Install

You need an olog version with `credentialEnv: 'aws-vault-exec'` support in both the CLI and daemon, and an `aws-vault` executable on the daemon's `PATH`. Use an AWS profile limited to the required Bedrock model calls.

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

The selected harness gets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_CREDENTIAL_EXPIRATION`, `AWS_VAULT`, `AWS_REGION` and `AWS_DEFAULT_REGION`. The profile must yield temporary credentials with a session token and expiry. The login supplies no container credential URL or authorization token. It needs no sandbox access to `~/.aws` or the keychain.

**The session’s tools can inherit the keys.** A copied snapshot remains usable until expiry. Limit the role to model calls, and do not print the environment.

With a live Pi adapter, olog renews the credentials in the running process. Existing children and clients that cached credentials keep their old copy. Claude Code and other launch-only sessions need a fresh launch after expiry. Choose the Bedrock model separately; this extension neither registers Pi providers nor disables independent refresh plugins.

Upgrade olog first and restart its daemon when no runs are live. After updating the extension, verify that `olog describe <workflow>` shows `temporary AWS keys in session environment` and start a new run. Existing runs retain their pinned login.

## Development

Run `npm test` with Node.js 24+ and `olog` on your `PATH`. The test uses a temporary home and workspace, installs this checkout, and checks both harness configs without making a model call or requesting AWS credentials.
