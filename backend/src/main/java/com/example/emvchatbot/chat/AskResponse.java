package com.example.emvchatbot.chat;

import com.example.emvchatbot.message.Citation;
import lombok.*;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AskResponse {
    private String messageId;
    private String answer;
    private List<Citation> citations;
}
