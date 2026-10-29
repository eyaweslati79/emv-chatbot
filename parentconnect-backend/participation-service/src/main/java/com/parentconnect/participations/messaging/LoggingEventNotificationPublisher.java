package com.parentconnect.participations.messaging;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@Profile("!rabbitmq")
public class LoggingEventNotificationPublisher implements EventNotificationPublisher {

    @Override
    public void publish(EventNotificationMessage message) {
        log.info("[NOTIFICATION] type={} eventId={} title='{}' actor={} recipients={} occurredAt={} messageId={}",
                message.type(), message.eventId(), message.eventTitle(), message.actorUserId(),
                message.recipientUserIds(), message.occurredAt(), message.messageId());
    }
}
