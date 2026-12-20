
import { View, Text } from 'react-native'
import { Link } from 'expo-router'

const signin = () => {
  return (
    <View>
      <Text>signin</Text>
      <Link href="/(auth)/signup">
        <Text>Create Account</Text>
      </Link>
    </View>
  )
}

export default signin