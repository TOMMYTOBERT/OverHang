import { useStore } from '@nanostores/react'
import type { Address } from '@solana/kit'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { $wallets, followWallet, unfollowWallet } from './data-access/watch-store'
import { OverhangFeatureTokens } from './overhang-feature-tokens'
import { Section } from './ui/overhang-ui'

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

// Follow any wallet by address, no connection needed. Each one gets its own bag below.
export function OverhangFeatureWallets() {
  const wallets = useStore($wallets)
  const [input, setInput] = useState('')
  const address = input.trim()
  const valid = ADDRESS_RE.test(address)

  return (
    <View className="gap-4">
      {wallets.map((a) => (
        <OverhangFeatureTokens
          key={a}
          onRemove={() => unfollowWallet(a)}
          owner={a as Address}
          title="Followed wallet"
        />
      ))}
      <Section title="Follow a wallet">
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setInput}
              placeholder="Paste any Solana wallet address"
              value={input}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            className={`rounded-full px-4 py-2.5 ${valid ? 'bg-brand' : 'bg-neutral-900'}`}
            disabled={!valid}
            onPress={() => {
              followWallet(address)
              setInput('')
            }}
          >
            <Text className={`font-semibold ${valid ? 'text-black' : 'text-neutral-600'}`}>Follow</Text>
          </Pressable>
        </View>
      </Section>
    </View>
  )
}
