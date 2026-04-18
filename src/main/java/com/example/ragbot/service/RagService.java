package com.example.ragbot.service;

import com.example.ragbot.model.Chunk;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
public class RagService {

    @Value("${groq.api.key}")
    private String apiKey;

    private static final String MODEL = "llama-3.3-70b-versatile";
    private static final String BASE_URL = "https://api.groq.com/openai/v1";

    public String generateAnswer(String question, List<Chunk> contextChunks) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .apiKey(apiKey)
                .baseUrl(BASE_URL)
                .modelName(MODEL)
                .temperature(0.1)
                .maxTokens(1024)
                .build();

        String context = formatContext(contextChunks);
        String userMessage = String.format(
                "Here is the relevant context:\n\n%s\n\n---\n\nUser question: %s\n\nPlease answer using only the context above.",
                context, question
        );
        return model.generate(userMessage);
    }

    private String formatContext(List<Chunk> chunks) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < chunks.size(); i++) {
            Chunk chunk = chunks.get(i);
            sb.append(String.format("<context index=\"%d\" source=\"%s\" title=\"%s\">\n%s\n</context>\n\n",
                    i + 1, chunk.getParentUrl(), chunk.getPageTitle(), chunk.getText()));
        }
        return sb.toString();
    }
}
