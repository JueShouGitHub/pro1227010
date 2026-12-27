import { getDefaultConfig } from 'expo/metro-config';
import { resolve } from 'node:path';

const config = getDefaultConfig(import.meta.dirname);

config.transformerPath = resolve(
    import.meta.dirname,
    './plugins/transform.ts'
);

export default config;