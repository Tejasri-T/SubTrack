import { Link } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView as RNSafeAreaView } from "react-native-safe-area-context";
import {styled} from "nativewind"

const SafeAreaView = styled(RNSafeAreaView);

export default function App() {
  return (
    <SafeAreaView className="flex-1 bg-background
p-5">
      <Text className="text-xl font-bold text-blue-500">
        Welcome to Nativewind!
      </Text>
      <Link href="/onboarding" className="mt-4 rounded bg-primary text-white p-4">Go to Onboarding</Link>
       <Link href="/(auth)/signin" className="mt-4 rounded bg-primary
text-white p-4">Go to Sign in</Link>
<Link href="/(auth)/signup" className="mt-4 rounded bg-primary
text-white p-4">Go to Sign up</Link>
  <Link
href={{
pathname: "/subscriptions/[id]",
params: { id: "claude"},
}}>
    Go to claude subscription
  </Link>
    </SafeAreaView>
  );
}