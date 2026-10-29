package com.parentconnect.participations.messaging;

/**
 * Abstraction de publication des notifications métier.
 * Implémentation par défaut : journalisation. Profil "rabbitmq" : publication AMQP.
 */
public interface EventNotificationPublisher {

    void publish(EventNotificationMessage message);
}
