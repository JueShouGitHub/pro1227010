import {SafeAreaView} from "react-native-safe-area-context";
import WebView from "react-native-webview";
import {game} from "@/game";

export default function GameScreen() {
    return <SafeAreaView style={{flex: 1}}>
        <WebView style={{flex: 1}} source={{html: game}} javaScriptEnabled></WebView>
    </SafeAreaView>
}