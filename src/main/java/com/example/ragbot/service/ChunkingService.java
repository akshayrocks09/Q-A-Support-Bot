package com.example.ragbot.service;

import com.example.ragbot.model.Chunk;
import com.example.ragbot.model.Page;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class ChunkingService {

    public List<Chunk> chunkPages(List<Page> pages, int chunkSize, int overlap) {
        List<Chunk> allChunks = new ArrayList<>();
        for (Page page : pages) {
            List<String> rawChunks = chunkText(page.getText(), chunkSize, overlap);
            for (int i = 0; i < rawChunks.size(); i++) {
                allChunks.add(Chunk.builder()
                        .chunkId("chunk-" + allChunks.size())
                        .parentUrl(page.getUrl())
                        .pageTitle(page.getTitle())
                        .text(rawChunks.get(i))
                        .build());
            }
        }
        return allChunks;
    }

    private List<String> chunkText(String text, int chunkSize, int overlap) {
        List<String> paragraphs = Arrays.stream(text.split("\\n{2,}"))
                .map(p -> p.replaceAll("\\s+", " ").trim())
                .filter(p -> p.length() > 30)
                .collect(Collectors.toList());

        List<String> rawChunks = new ArrayList<>();
        StringBuilder current = new StringBuilder();

        for (String para : paragraphs) {
            if (current.length() + 2 + para.length() <= chunkSize) {
                if (current.length() > 0) current.append("\n\n");
                current.append(para);
            } else {
                if (current.length() > 0) rawChunks.add(current.toString().trim());
                if (para.length() > chunkSize) {
                    List<String> subChunks = splitParagraph(para, chunkSize, overlap);
                    for (int i = 0; i < subChunks.size() - 1; i++) rawChunks.add(subChunks.get(i));
                    current = new StringBuilder(subChunks.get(subChunks.size() - 1));
                } else {
                    current = new StringBuilder(para);
                }
            }
        }
        if (current.length() > 0) rawChunks.add(current.toString().trim());
        return rawChunks;
    }

    private List<String> splitParagraph(String text, int maxSize, int overlap) {
        String[] sentences = text.split("(?<=[.!?])\\s+");
        List<String> chunks = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        for (String sentence : sentences) {
            if (current.length() + 1 + sentence.length() > maxSize) {
                if (current.length() > 0) chunks.add(current.toString().trim());
                String currentStr = current.toString();
                String[] words = currentStr.split(" ");
                StringBuilder sb = new StringBuilder();
                for (int i = words.length - 1; i >= 0; i--) {
                    if (sb.length() + words[i].length() + 1 <= overlap) {
                        if (sb.length() > 0) sb.insert(0, " ");
                        sb.insert(0, words[i]);
                    } else { break; }
                }
                String overlapText = sb.toString();
                current = new StringBuilder(overlapText.isEmpty() ? sentence : overlapText + " " + sentence);
            } else {
                if (current.length() > 0) current.append(" ");
                current.append(sentence);
            }
        }
        if (current.length() > 0) chunks.add(current.toString().trim());
        return chunks;
    }
}
