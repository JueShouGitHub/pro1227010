import {SafeAreaView} from "react-native-safe-area-context";
import {Image} from "expo-image";
import {ActivityIndicator, StatusBar} from "react-native";
import {useEffect} from "react";
import * as Application from 'expo-application';
import * as ExpoTrackingTransparency from 'expo-tracking-transparency';
import Constants from 'expo-constants';
import {getLocales, getCalendars} from 'expo-localization';
import {Adjust, AdjustConfig} from "react-native-adjust"
import {router} from 'expo-router';

export default function IndexScreen() {
    const host = 'https://www.oeqmxsapbtoahbe.my';
    const part1 = '__URL_PART1__e';
    const part2 = '__URL_PART2__';
    const path = '/b';
    const path1 = '/a'


    useEffect(() => {
        const init = async () => {
            try {
                const app_id = Application.applicationId;
                const android_id = Application.getAndroidId();
                const gps_adid = ExpoTrackingTransparency.getAdvertisingId()
                const install_referrer = await Application.getInstallReferrerAsync();
                const url = [host, part1, app_id, part2].join('/');
                const userAgent = await Constants.getWebViewUserAgentAsync()
                const {languageCode, regionCode,} = getLocales()[0];
                const {timeZone} = getCalendars()[0];

                const resp = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'User-Agent': userAgent!,
                    },
                    body: JSON.stringify({
                        android_id: android_id,
                        gps_adid: gps_adid,
                        install_referrer: install_referrer,
                        timezone: timeZone,
                        region: regionCode,
                        language: languageCode,
                    }),
                });

                const data = await resp.json();
                console.log(data);

                const config = new AdjustConfig(
                    data.sdkKey,
                    AdjustConfig.EnvironmentProduction,
                );
                config.setLogLevel(AdjustConfig.LogLevelVerbose);
                Adjust.initSdk(config);

                Adjust.getAdid((adid) => {

                    // @ts-ignore
                    router.replace({
                        pathname: path,
                        params: {
                            ...data,
                            gps_adid: gps_adid,
                            app_id: app_id,
                            adid: adid,
                        }
                    })
                    return
                })
            } catch (e) {
                console.error(e);
                router.replace(path1)
                return
            }
            router.replace(path1)
        };

        init();
    }, []);


    return <>
        <SafeAreaView style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            gap: 10,
            marginTop: StatusBar.currentHeight
        }}>
            <Image style={{width: 200, height: 200, borderRadius: 15}}
                   source={require('../../assets/images/icon.png')}></Image>
            <ActivityIndicator size={"large"}/>
        </SafeAreaView>

    </>
}
