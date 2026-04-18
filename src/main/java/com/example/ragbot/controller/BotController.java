package com.example.ragbot.controller;

import com.example.ragbot.model.*;
import com.example.ragbot.service.*;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@RestController
@RequestMapping("/")
@CrossOrigin(origins = "*")
public class BotController {

    private final CrawlerService crawlerService;
    private final ChunkingService chunkingService;
    private final EmbeddingService embeddingService;
    private final VectorStoreService vectorStoreService;
    private final RagService ragService;

    public BotController(CrawlerService crawlerService,
                         ChunkingService chunkingService,
                         EmbeddingService embeddingService,
                         VectorStoreService vectorStoreService,
                         RagService ragService) {
        this.crawlerService = crawlerService;
        this.chunkingService = chunkingService;
        this.embeddingService = embeddingService;
        this.vectorStoreService = vectorStoreService;
        this.ragService = ragService;
    }

    @PostConstruct
    public void init() { vectorStoreService.load(); }

    @GetMapping("/health")
    public ResponseEntity<?> health() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "ok");
        response.put("indexed_chunks", vectorStoreService.getSize());
        response.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/crawl")
    public ResponseEntity<?> crawl(@RequestBody CrawlRequest request) {
        try {
            List<Page> pages = crawlerService.crawl(request.getBaseUrl(), request.getMaxPages());
            if (pages.isEmpty()) return ResponseEntity.badRequest().body(Map.of("error", "No pages crawled"));

            List<Chunk> chunks = chunkingService.chunkPages(pages, 1000, 200);
            for (Chunk chunk : chunks) chunk.setEmbedding(embeddingService.embedText(chunk.getText()));

            vectorStoreService.clear();
            vectorStoreService.addChunks(chunks);
            vectorStoreService.save();

            return ResponseEntity.ok(Map.of("message", "Done", "pages", pages.size(), "chunks", chunks.size()));
        } catch (Exception e) { return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage())); }
    }

    @PostMapping("/ask")
    public ResponseEntity<?> ask(@RequestBody AskRequest request) {
        try {
            List<Float> queryEmbedding = embeddingService.embedText(request.getQuestion());
            List<Chunk> topChunks = vectorStoreService.search(queryEmbedding, request.getTopK(), 0.1);
            if (topChunks.isEmpty()) return ResponseEntity.ok(Map.of("answer", "No info", "sources", List.of()));

            String answer = ragService.generateAnswer(request.getQuestion(), topChunks);
            List<String> sources = topChunks.stream().map(Chunk::getParentUrl).distinct().collect(Collectors.toList());

            return ResponseEntity.ok(Map.of("answer", answer, "sources", sources));
        } catch (Exception e) { return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage())); }
    }
}
