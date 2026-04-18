package com.example.ragbot.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Chunk {
    private String chunkId;
    private String parentUrl;
    private String pageTitle;
    private String text;
    private List<Float> embedding;
}
