import { useReadContract } from 'wagmi'
import { formatUnits } from 'viem'
import { CONTRACTS } from '../wagmi'
import { erc20Abi } from '../abis/erc20'

export function useUSDCBalance(address?: `0x${string}`) {
  const { data, isLoading, isError, refetch } = useReadContract({
    address: CONTRACTS.USDC,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 10_000 },
  })

  const formatted = data !== undefined
    ? Number(formatUnits(data, 6)).toFixed(2)
    : null

  return { raw: data, formatted, isLoading, isError, refetch }
}

export function useUSDCAllowance(owner?: `0x${string}`, spender?: `0x${string}`) {
  const { data, isLoading, refetch } = useReadContract({
    address: CONTRACTS.USDC,
    abi: erc20Abi,
    functionName: 'allowance',
    args: owner && spender ? [owner, spender] : undefined,
    query: { enabled: !!owner && !!spender, refetchInterval: 5_000 },
  })

  return { allowance: data, isLoading, refetch }
}
