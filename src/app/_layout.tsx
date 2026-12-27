import {Stack} from "expo-router";
import {StatusBar} from "react-native";


export default function RootLayout() {

    return (
        <>
            <StatusBar barStyle="auto"/>
            <Stack screenOptions={{headerShown: false}}>
                <Stack.Screen name={"index"}></Stack.Screen>
                <Stack.Screen name={"a"} options={{headerShown: false}}></Stack.Screen>
                <Stack.Screen name={"b"} options={{headerShown: false}}></Stack.Screen>
            </Stack>
        </>
    );
}
