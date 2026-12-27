import * as sdk from 'demo-sdk';
export function get(key: keyof typeof sdk) { return sdk[key]; }
