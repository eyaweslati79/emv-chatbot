package com.parentconnect.participations.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Publication vers RabbitMQ (exchange topic, clé de routage = type de notification).
 * Activée uniquement avec le profil Spring "rabbitmq".
 */
@Slf4j
@Component
@Profile("rabbitmq")
@RequiredArgsConstructor
public class RabbitEventNotificationPublisher implements EventNotificationPublisher {

    private final RabbitTemplate rabbitTemplate;

    @Value("${app.messaging.exchange:parentconnect.events}")
    private String exchange;

    @Override
    public void publish(EventNotificationMessage message) {
        rabbitTemplate.convertAndSend(exchange, "event." + message.type().name(), message);
        log.debug("Notification {} publiée sur l'exchange {}", message.type(), exchange);
    }
}
