import { getBase64Encoder, getTransactionDecoder, getCompiledTransactionMessageDecoder } from '@solana/kit'
const J='https://lite-api.jup.ag/swap/v1', M='5DLMQuAJdQp4sWvPoNqNqLx8uEjWcFBaTLxLDRCBpump'
const q=await (await fetch(`${J}/quote?inputMint=${M}&outputMint=So11111111111111111111111111111111111111112&amount=1000000000&slippageBps=300`)).json()
// top holder #1 as a stand-in owner; we only build + decode, never sign
const owner='5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'
const s=await (await fetch(`${J}/swap`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({quoteResponse:q,userPublicKey:owner,dynamicComputeUnitLimit:true,prioritizationFeeLamports:'auto'})})).json()
const tx=getTransactionDecoder().decode(getBase64Encoder().encode(s.swapTransaction))
const msg=getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
console.log('signers:',Object.keys(tx.signatures),'version:',msg.version,'instructions:',msg.instructions.length,'feePayer:',msg.staticAccounts[0])
