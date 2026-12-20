import { Link } from 'expo-router'
import { Text, View } from 'react-native'


const signup = () => {
  return (
    <View>
      <Text>signup</Text>
      <Link href="/(auth)/login">Login</Link>
    </View>
  )
}

export default signup