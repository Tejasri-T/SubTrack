import "@/global.css";
import { Link } from "expo-router";
import { Text, View } from "react-native";
 
export default function App() {
  return (
    <View className="flex-1 items-center justify-center bg-white">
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
    </View>
  );
}