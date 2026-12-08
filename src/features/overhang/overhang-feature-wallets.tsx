import { useStore } from '@nanostores/react'
import { normalizeSkrName, resolveSkrDomain } from '@solana-mobile/skr-domain'
import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { Input } from 'heroui-native/input'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

import { ShellUiFocusRing } from '@/features/shell/ui/shell-ui-gradient'

import { isAddress } from './data-access/overhang-core'
import { $wallets, followWallet, unfollowWallet } from './data-access/watch-store'
import { OverhangFeatureTokens } from './overhang-feature-tokens'
import { Section, short } from './ui/overhang-ui'

// What the box holds: a wallet address, a .skr name ("beeman" or "beeman.skr"), or nothing usable yet.
function parseInput(input: string): { address: string } | { name: string } | null {
  const v = input.trim()
  if (!v) return null
  if (isAddress(v)) return { address: v }
  try {
    return { name: normalizeSkrName(v) } // rejects subdomains, other TLDs and empty labels before any RPC call
  } catch {
    return null
  }
}

// Follow any wallet by address or .skr name, no connection needed. Each one gets its own bag below.
export function OverhangFeatureWallets() {
  const wallets = useStore($wallets)
  const [input, setInput] = useState('')
  const [focused, setFocused] = useState(false)
  const parsed = parseInput(input)
  const name = parsed && 'name' in parsed ? parsed.name : null

  // Look the name up once typing pauses, not on every keystroke.
  const [lookup, setLookup] = useState<string | null>(null)
  useEffect(() => {
    const t = setTimeout(() => setLookup(name), 400)
    return () => clearTimeout(t)
  }, [name])

  // Forward lookups are never cached: names change owners, so the answer is only good when it's read.
  const resolved = useQuery({
    queryKey: ['skr-forward', lookup],
    enabled: !!lookup,
    queryFn: () => resolveSkrDomain(mainnetRpc, lookup!),
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  })
  const current = !!name && lookup === name // the answer on screen belongs to what's typed now
  const owner = current ? resolved.data?.owner : undefined
  const target = parsed && 'address' in parsed ? parsed.address : (owner ?? null)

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
            <ShellUiFocusRing focused={focused}>
              <Input
                className="android:focus:border-transparent"
                onBlur={() => setFocused(false)}
                onFocus={() => setFocused(true)}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setInput}
                placeholder="Wallet address or .skr name"
                value={input}
              />
            </ShellUiFocusRing>
          </View>
          <Pressable
            accessibilityRole="button"
            className={`rounded-full px-4 py-2.5 ${target ? 'bg-white' : 'bg-neutral-900'}`}
            disabled={!target}
            onPress={() => {
              if (!target) return
              followWallet(target)
              setInput('')
            }}
          >
            <Text className={`font-semibold ${target ? 'text-black' : 'text-neutral-600'}`}>Follow</Text>
          </Pressable>
        </View>
        {name ? (
          <Text className="text-sm text-neutral-500">
            {!current || resolved.isFetching ? (
              `Looking up ${name}.skr…`
            ) : resolved.isError ? (
              "Couldn't look up .skr names right now. Paste the address instead."
            ) : owner ? (
              // Show the address the name points to before following it: names can change hands.
              <>
                <Text className="text-white">{name}.skr</Text> → {short(owner)}
              </>
            ) : (
              `No wallet owns ${name}.skr.`
            )}
          </Text>
        ) : null}
      </Section>
    </View>
  )
}
