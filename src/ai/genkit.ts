/**
 * @fileOverview Initializes and configures the Genkit AI toolkit.
 * This file creates and exports a single, configured 'ai' instance.
 */

import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

// Initialize and configure the AI instance in one step.
export const ai = genkit({
  plugins: [
    googleAI(),
  ],
  model: googleAI.model('gemini-2.5-flash'), // Define o modelo padrão globalmente
});

export { z };
