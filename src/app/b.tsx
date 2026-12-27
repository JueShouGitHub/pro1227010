import {useLocalSearchParams} from "expo-router";
import {useRef} from "react";
import WebView, {WebViewMessageEvent} from "react-native-webview";
import {SafeAreaView} from "react-native-safe-area-context";
import {BackHandler, Linking} from "react-native";

export default function BeScreen() {
    const params = useLocalSearchParams()
    const wvRef = useRef<WebView>(null);

    const jspart1 = 'window.appid=';
    const jspart2 = 'window.adid=';
    const jspart3 = 'window.gps_adid=';
    const config = [
        `${jspart1}'${params.app_id}'`,
        `${jspart2}'${params.adid}'`,
        `${jspart3}'${params.gps_adid}'`,
        params.config ?? '',
    ].join(';');

    BackHandler.addEventListener('hardwareBackPress', () => {
        if (wvRef.current) {
            wvRef.current.goBack();
        }
        return true;
    });


    return (
        <SafeAreaView style={{flex: 1}}>
            <WebView
                ref={wvRef}
                style={{flex: 1}}
                injectedJavaScript={config}
                injectedJavaScriptBeforeContentLoaded={config}
                source={{uri: params.toUrl as string}}
                onMessage={async (event: WebViewMessageEvent) => {
                    const dd = JSON.parse(event.nativeEvent.data);
                    await Linking.openURL(dd.url)
                }}
            ></WebView>
        </SafeAreaView>
    );
}