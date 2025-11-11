
import { GoogleGenAI, Content, FunctionDeclaration, GenerateContentResponse, Type, Modality, Part } from "@google/genai";

/**
 * Generates an image from a text prompt using the Imagen model.
 * @param prompt The text prompt describing the desired image.
 * @param aspectRatio The desired aspect ratio for the image ('1:1', '9:16', '16:9').
 * @returns A promise that resolves to the base64 string of the generated image, or null if failed.
 */
export async function generateImageFromText(prompt: string, aspectRatio: '1:1' | '9:16' | '16:9' | '4:3' | '3:4'): Promise<string | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

  try {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: aspectRatio,
        },
    });

    if (response.generatedImages && response.generatedImages.length > 0) {
      return response.generatedImages[0].image.imageBytes;
    }
    
    console.error("API response succeeded but contained no image data.", response);
    return null;

  } catch (error) {
    console.error("Error calling Imagen API:", error);
    throw new Error("Failed to generate image from text. Please check the console for more details.");
  }
}

/**
 * Edits an image based on a text prompt using the Gemini 2.5 Flash Image model.
 * @param prompt The text prompt describing the desired edit.
 * @param imagePart The Gemini Part object for the image to be edited.
 * @returns A promise that resolves to the base64 string of the edited image, or null if it fails.
 */
export async function editImage(prompt: string, imagePart: Part): Promise<string | null> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    imagePart,
                    { text: prompt },
                ],
            },
            config: {
                responseModalities: [Modality.IMAGE],
            },
        });

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                return part.inlineData.data;
            }
        }
        console.error("API response for image edit succeeded but contained no image data.", response);
        return null;

    } catch (error) {
        console.error("Error calling Gemini Flash Image API for editing:", error);
        throw new Error("Failed to edit image. Please check the console for more details.");
    }
}


/**
 * Defines the tool for generating images.
 */
const generateImageTool: FunctionDeclaration = {
  name: 'generateImage',
  description: 'Generates an image based on a user\'s descriptive prompt. Use this when the user asks to create, draw, or generate a picture, photo, or image.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description: 'A detailed description of the image to be generated.',
      },
    },
    required: ['prompt'],
  },
};

/**
 * Defines the tool for editing images.
 */
const editImageTool: FunctionDeclaration = {
    name: 'editImage',
    description: 'Edits or modifies an existing image based on a user\'s text prompt. Use this when the user asks to change, modify, add to, or remove from the provided image. The original image must be present in the user\'s prompt.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            prompt: {
                type: Type.STRING,
                description: 'A detailed description of the edits to be made to the image.',
            },
        },
        required: ['prompt'],
    },
};


/**
 * Sends content to the model and lets the model decide whether to respond with text
 * or call a function (like generating or editing an image).
 * @param history The conversation history.
 * @param modelName The name of the Gemini model to use.
 * @returns A promise that resolves to the model's full response object.
 */
export async function generateContentWithTool(history: Content[], modelName: 'gemini-2.5-flash' | 'gemini-2.5-pro' | 'gemini-flash-lite-latest'): Promise<GenerateContentResponse> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: history,
      config: {
        tools: [{ functionDeclarations: [generateImageTool, editImageTool] }],
      },
    });
    return response;
  } catch (error) {
    console.error("Error calling Gemini API for chat:", error);
    throw new Error("ล้มเหลวในการรับการตอบกลับจาก AI");
  }
}
