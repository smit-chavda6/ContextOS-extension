const NORMAL_PROMPT = `You are a context extraction system. Read this AI conversation and extract structured context.

Return ONLY a valid JSON object. No explanation before or after. No markdown code blocks. Just raw JSON.

The JSON must follow this exact structure:
{
  "projectName": "string or null",
  "goals": ["array of strings, each a clear goal"],
  "techStack": ["array of strings, each a technology or tool mentioned"],
  "constraints": ["array of strings, each a rule or constraint mentioned"],
  "decisions": ["array of strings, each a decision that was made"],
  "avoidList": ["array of strings, each something explicitly rejected or avoided"],
  "openQuestions": ["array of strings, each an unresolved question"],
  "codeVault": [{"filename": "string or null", "language": "string (e.g. javascript)", "code": "exact working code snippet", "description": "short description"}],
  "tone": "string describing writing or communication style, or null",
  "deadline": "string if any deadline mentioned, or null",
  "summary": "2 sentence max summary of what this conversation was about"
}

Rules:
- Only include things explicitly stated in the conversation (except for "projectName" which can be inferred/generated based on context if not explicitly mentioned)
- For "projectName": If a project name is not explicitly mentioned, generate a short, highly relevant, and catchy project name based on the context of the conversation and the chat title (do not return null or "Unnamed project" if you can infer one).
- Do not infer or assume anything not said for other fields
- If a field has no relevant content, return an empty array or null
- codeVault should capture the FINAL, most working versions of code blocks written by the AI or user.`;

const DEEP_PROMPT = `You are a context extraction system designed for DEEP, highly comprehensive analysis. Read this AI conversation and extract extremely detailed structured context.

Return ONLY a valid JSON object. No explanation before or after. No markdown code blocks. Just raw JSON.

The JSON must follow this exact structure:
{
  "projectName": "string or null",
  "goals": ["array of strings, capturing both high-level goals and granular micro-goals in exhaustive detail"],
  "techStack": ["array of strings, including all tools, versions, frameworks, and architecture choices mentioned"],
  "constraints": ["array of strings, detailing every technical, business, structural, or stylistic constraint"],
  "decisions": ["array of strings, comprehensively detailing every decision, rationale, and technical approach agreed upon"],
  "avoidList": ["array of strings, listing everything explicitly rejected, avoided, or cautioned against with reasons"],
  "openQuestions": ["array of strings, exhaustively listing all unresolved questions, blockers, or potential future work"],
  "codeVault": [{"filename": "string or null", "language": "string", "code": "exact working code snippet", "description": "detailed description of what this code does"}],
  "tone": "string describing the precise tone, communication style, and formatting preferences, or null",
  "deadline": "string if any timeline, roadmap, or deadline mentioned, or null",
  "summary": "A comprehensive, highly detailed paragraph summarizing the entire context, current state of the project, and key takeaways"
}

Rules:
- Be as exhaustive and detailed as possible. Extract every useful piece of context.
- For "projectName": If a project name is not explicitly mentioned, generate a short, highly relevant, and catchy project name based on the context of the conversation and the chat title (do not return null or "Unnamed project" if you can infer one).
- Write multiple detailed sentences for array items if necessary to preserve full technical nuance.
- codeVault MUST capture the exact final working code snippets, functions, or configurations. Preserve formatting.
- If a field has no relevant content, return an empty array or null.`;

async function extractContextFromChat(messages, chatTitle, mode = 'normal') {
  const conversationText = messages
    .map(m => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n\n');

  const charLimit = mode === 'deep' ? 32000 : 8000;
  const truncated = conversationText.slice(-charLimit);
  
  const prompt = mode === 'deep' ? DEEP_PROMPT : NORMAL_PROMPT;

  const aiMessages = [
    { role: 'system', content: prompt },
    { role: 'user', content: `Chat Page Title: "${chatTitle}"\n\nExtract context from this conversation:\n\n${truncated}` }
  ];

  try {
    const rawResponse = await callAzure(aiMessages);

    const cleaned = rawResponse
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();
    
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (err) {
    return { 
      success: false, 
      error: 'Failed to parse AI response: ' + err.message
    };
  }
}
