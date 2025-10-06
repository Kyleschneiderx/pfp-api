import OpenAI from 'openai';
import config from '../../configs/openai.js';

const openai = new OpenAI({
    apiKey: config.apiKey,
});

export default openai;
