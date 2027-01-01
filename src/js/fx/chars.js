// 火里烧的字：中文版用汉字，其他语言用各种文字混在一起。各 64 个。
import { isZh } from '../i18n.js';
const ZH = '词元火焚烧炉光热字句问答想写码算推理图文声意言语思学习记忆读行走看听说做改查找试错对成为你我他们何时今明日月天地人心手口';
const WORLD = 'ABDEFGHKMNQRSTWXYabdefghkmnqrtwy?&火字言心人日月天語光あのかテルトンДЖИФЯбжяéñüçø';
export const chars = () => (isZh() ? ZH : WORLD);
