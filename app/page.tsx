import { cookies } from 'next/headers'
import { Onboarding } from '@/components/onboarding'

export default async function Page() {
  const cookieStore = await cookies()
  return <Onboarding seen={cookieStore.get('rl-intro')?.value === '1'} />
}
