package com.example.ragbot.service;

import com.example.ragbot.model.Chunk;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class VectorStoreService {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private List<Chunk> chunks = new ArrayList<>();
    private String storePath = "./data/vector-store.json";

    public synchronized void save() {
        try {
            File file = new File(storePath);
            File parent = file.getParentFile();
            if (parent != null && !parent.exists()) parent.mkdirs();
            objectMapper.writeValue(file, chunks);
        } catch (IOException e) { log.error("Failed to save: {}", e.getMessage()); }
    }

    public synchronized void load() {
        File file = new File(storePath);
        if (!file.exists()) return;
        try {
            chunks = objectMapper.readValue(file, new TypeReference<List<Chunk>>() {});
        } catch (IOException e) { log.error("Failed to load: {}", e.getMessage()); }
    }

    public synchronized void clear() { chunks.clear(); }
    public synchronized void addChunks(List<Chunk> newChunks) { chunks.addAll(newChunks); }
    public int getSize() { return chunks.size(); }

    public List<Chunk> search(List<Float> queryEmbedding, int k, double minScore) {
        return chunks.stream()
                .map(chunk -> new ScoredChunk(chunk, cosineSimilarity(queryEmbedding, chunk.getEmbedding())))
                .filter(sc -> sc.score >= minScore)
                .sorted((a, b) -> Double.compare(b.score, a.score))
                .limit(k)
                .map(sc -> sc.chunk)
                .collect(Collectors.toList());
    }

    private double cosineSimilarity(List<Float> a, List<Float> b) {
        double dot = 0.0, normA = 0.0, normB = 0.0;
        for (int i = 0; i < a.size() && i < b.size(); i++) {
            dot += a.get(i) * b.get(i);
            normA += a.get(i) * a.get(i);
            normB += b.get(i) * b.get(i);
        }
        return (normA == 0.0 || normB == 0.0) ? 0.0 : dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    private static class ScoredChunk {
        final Chunk chunk;
        final double score;
        ScoredChunk(Chunk chunk, double score) { this.chunk = chunk; this.score = score; }
    }
}
