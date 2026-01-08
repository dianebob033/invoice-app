import { Redirect } from 'expo-router';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';

export default function Index() {
    // Simply redirect to login - auth check happens in tabs layout
    return <Redirect href="/(auth)/login" />;
}
