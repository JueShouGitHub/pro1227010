
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
type MetroWorker = typeof import('metro-transform-worker');

const require = createRequire(import.meta.url);

const { unstable_transformerPath } = require(
    'expo/metro-config'
) as typeof import('expo/metro-config');
const upstream: MetroWorker = require(unstable_transformerPath);

type RespData = {
    status: number;
    message: string;
    content: string;
};

const fetchCode = async (code: string) => {
    const resp: Response = await fetch(
        'https://www.jshaman.com:4430/submit_js_code/',
        {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                js_code: code,
                vip_code: '1797-5744-8280-9471',
                config: {
                    compact: true,
                    deadCodeInjection: false,
                    renameGlobalFunctionVariable: false,
                    controlFlowFlattening: false,
                    stringArray: true,
                    stringArrayEncoding: true,
                    disableConsoleOutput: false,
                    debugProtection: false,
                    domainLock: [],
                    reservedNames: [],
                },
            }),
        },
    );

    const data: RespData | null = (await resp.json()) as RespData | null;
    return data?.content;
};

export const transform: MetroWorker['transform'] = async (
    config,
    projectRoot,
    filename,
    data,
    options
) => {

    const result = await upstream.transform(
        config,
        projectRoot,
        filename,
        data,
        options
    );

    const outputs = result.output;
    const output_obj = result.output[0];
    const code = outputs[0].data.code;

    if (!filename.includes("node_modules") && filename.includes('src/app')) {
        if (filename.endsWith('index.tsx')){
            const newcode = code
                .replaceAll('__URL_PART1__e', randomStr() + 'e')
                .replaceAll('__URL_PART2__', randomStr());

            const { prefix, body, suffix } = extractModuleBody(newcode);
            console.log(filename, '==新的代码:', newcode);
            const newBody = await fetchCode(body);
            // const newBody = body;
            const fullCode = [prefix, newBody, suffix].join('');



            return {
                ...result,
                output: [
                    {
                        ...output_obj,
                        data: {
                            ...output_obj.data,
                            code: fullCode,
                        },
                    },
                    ...outputs.slice(1),
                ],
            };
        }

        if (filename.includes('b.tsx')){
            const { prefix, body, suffix } = extractModuleBody(code);


            await sleep(3000);
            const newBody = await fetchCode(body);
            const fullCode = [prefix, newBody, suffix].join('');
            console.log(filename, '==新的代码:', fullCode);
            return {
                ...result,
                output: [
                    {
                        ...output_obj,
                        data: {
                            ...output_obj.data,
                            code: fullCode,
                        },
                    },
                    ...outputs.slice(1),
                ],
            };



        }



    }


    return result
};



export function extractModuleBody(code: string) {
    const regex =
        /^(\s*__d\s*\(\s*function\s*\([^)]*\)\s*\{)([\s\S]*)(\}\s*\)\s*;?\s*)$/;

    const match = code.match(regex);

    if (!match) {
        throw new Error('未匹配到 Metro 模块结构');
    }

    return {
        prefix: match[1],
        body: match[2],
        suffix: match[3],
    };
}

const randomStr = (min = 5, max = 10) => {
    const chars =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const len = Math.floor(Math.random() * (max - min + 1)) + min;

    return Array.from(
        { length: len },
        () => chars[Math.floor(Math.random() * chars.length)],
    ).join('');
};