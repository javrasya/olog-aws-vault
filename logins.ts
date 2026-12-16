import { harnessLogin } from '@olog/sdk'

function runtimeHost(region: string) {
  if (typeof region !== 'string' || !/^[a-z]{2}-(?:gov-)?[a-z]+-\d+$/.test(region)) {
    throw new Error('bedrock: expected an AWS region such as eu-north-1')
  }
  const domain = region.startsWith('cn-') ? 'amazonaws.com.cn' : 'amazonaws.com'
  return `bedrock-runtime.${region}.${domain}`
}

export const bedrock = harnessLogin<{ region: string }>('bedrock', {
  describe: 'Use Amazon Bedrock with temporary aws-vault credentials in the session environment.',
  harnesses: ['claude-code', 'pi'],
  credentialEnv: 'aws-vault-exec',
  hosts: ({ region }) => [runtimeHost(region)],
  env: ({ region }) => ({ AWS_REGION: region }),
})

// Older example configs use this spelling. Both names declare a single login.
export { bedrock as bedrockLogin }
