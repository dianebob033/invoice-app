import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    Share,
    Linking,
} from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/money';
import { InvoiceWithRelations } from '@/types/database';

export default function InvoiceDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useAuth();
    const [invoice, setInvoice] = useState<InvoiceWithRelations | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);

    useEffect(() => {
        fetchInvoice();
    }, [id]);

    const fetchInvoice = async () => {
        if (!id || !user) return;

        const { data, error } = await supabase
            .from('invoices')
            .select('*, client:clients(*), items:invoice_items(*)')
            .eq('id', id)
            .eq('user_id', user.id)
            .single();

        if (error) {
            Alert.alert('Error', 'Invoice not found');
            router.back();
        } else {
            setInvoice(data as InvoiceWithRelations);
        }
        setIsLoading(false);
    };

    const handleStatusChange = async (newStatus: string) => {
        if (!invoice) return;

        const { error } = await supabase
            .from('invoices')
            .update({ status: newStatus })
            .eq('id', invoice.id);

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            setInvoice({ ...invoice, status: newStatus as any });
        }
    };

    const handleGeneratePDF = async () => {
        if (!invoice) return;

        setIsGenerating(true);

        try {
            const supabaseUrl = 'https://sdmqiflkrsgpymecldiq.supabase.co';
            const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNkbXFpZmxrcnNncHltZWNsZGlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjczODE4MDAsImV4cCI6MjA4Mjk1NzgwMH0.tEZA8xlBQv1RLjxFjDIT-PbAzeAdtSJmCVbzVREhMRQ';

            const response = await fetch(
                `${supabaseUrl}/functions/v1/generate-invoice-pdf`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${supabaseAnonKey}`,
                        'apikey': supabaseAnonKey,
                    },
                    body: JSON.stringify({ invoiceId: invoice.id }),
                }
            );

            // Debug: show status
            if (!response.ok) {
                const errorText = await response.text();
                Alert.alert('HTTP Error', `Status ${response.status}: ${errorText.substring(0, 300)}`);
                throw new Error(`HTTP ${response.status}`);
            }

            const result = await response.json();

            if (!result.success) {
                Alert.alert('API Error', result.error || 'Unknown error');
                throw new Error(result.error || 'Failed to generate PDF');
            }

            // Success! Share the invoice
            await Share.share({
                message: `Invoice ${invoice.invoice_number} - View and print this invoice`,
                title: `Invoice ${invoice.invoice_number}`,
            });

            Alert.alert(
                'PDF Ready',
                'The invoice HTML has been generated. To save as PDF:\n\n1. Open in a browser\n2. Print → Save as PDF',
                [{ text: 'OK' }]
            );

        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to generate PDF');
        }

        setIsGenerating(false);
    };

    const handleShare = async () => {
        if (!invoice) return;

        try {
            await Share.share({
                message: `Invoice ${invoice.invoice_number}\nAmount: ${formatCurrency(invoice.total_cents, invoice.currency)}\nClient: ${invoice.client?.name}`,
                title: `Invoice ${invoice.invoice_number}`,
            });
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    const getStatusStyle = (status: string) => {
        switch (status) {
            case 'paid':
                return { backgroundColor: '#ECFDF5', color: '#059669' };
            case 'sent':
                return { backgroundColor: '#EFF6FF', color: '#2563EB' };
            default:
                return { backgroundColor: '#F3F4F6', color: '#6B7280' };
        }
    };

    if (isLoading) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

    if (!invoice) {
        return null;
    }

    const statusStyle = getStatusStyle(invoice.status);

    return (
        <>
            <Stack.Screen
                options={{
                    headerShown: true,
                    title: invoice.invoice_number,
                    headerStyle: { backgroundColor: '#fff' },
                    headerTintColor: '#111827',
                }}
            />
            <ScrollView style={styles.container}>
                {/* Status Bar */}
                <View style={styles.statusBar}>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.backgroundColor }]}>
                        <Text style={[styles.statusText, { color: statusStyle.color }]}>
                            {invoice.status.toUpperCase()}
                        </Text>
                    </View>
                    <View style={styles.statusButtons}>
                        {invoice.status !== 'sent' && (
                            <TouchableOpacity
                                style={styles.statusButton}
                                onPress={() => handleStatusChange('sent')}
                            >
                                <Text style={styles.statusButtonText}>Mark Sent</Text>
                            </TouchableOpacity>
                        )}
                        {invoice.status !== 'paid' && (
                            <TouchableOpacity
                                style={[styles.statusButton, styles.paidButton]}
                                onPress={() => handleStatusChange('paid')}
                            >
                                <Text style={[styles.statusButtonText, { color: '#fff' }]}>Mark Paid</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Client Info */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Bill To</Text>
                    <Text style={styles.clientName}>{invoice.client?.name}</Text>
                    {invoice.client?.email && (
                        <Text style={styles.clientDetail}>{invoice.client.email}</Text>
                    )}
                    {invoice.client?.phone && (
                        <Text style={styles.clientDetail}>{invoice.client.phone}</Text>
                    )}
                </View>

                {/* Invoice Info */}
                <View style={styles.section}>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Invoice Date</Text>
                        <Text style={styles.infoValue}>
                            {new Date(invoice.invoice_date).toLocaleDateString()}
                        </Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Due</Text>
                        <Text style={styles.infoValue}>{invoice.due_terms}</Text>
                    </View>
                </View>

                {/* Line Items */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Items</Text>
                    {invoice.items?.map((item, index) => (
                        <View key={index} style={styles.lineItem}>
                            <View style={styles.lineItemInfo}>
                                <Text style={styles.lineItemDesc}>{item.description}</Text>
                                <Text style={styles.lineItemMeta}>
                                    {formatCurrency(item.rate_cents, invoice.currency)} × {item.qty}
                                </Text>
                            </View>
                            <Text style={styles.lineItemAmount}>
                                {formatCurrency(item.amount_cents, invoice.currency)}
                            </Text>
                        </View>
                    ))}
                </View>

                {/* Total */}
                <View style={styles.totalSection}>
                    <Text style={styles.totalLabel}>BALANCE DUE</Text>
                    <Text style={styles.totalAmount}>
                        {invoice.currency} {formatCurrency(invoice.balance_due_cents, invoice.currency)}
                    </Text>
                </View>

                {/* Actions */}
                <View style={styles.actions}>
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={handleGeneratePDF}
                        disabled={isGenerating}
                    >
                        <Text style={styles.actionButtonText}>
                            {isGenerating ? 'Generating...' : '📄 Generate PDF'}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
                        <Text style={styles.actionButtonText}>📤 Share</Text>
                    </TouchableOpacity>
                </View>

                {/* Notes */}
                {invoice.notes && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Notes</Text>
                        <Text style={styles.notes}>{invoice.notes}</Text>
                    </View>
                )}
            </ScrollView>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    loading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F9FAFB',
    },
    statusBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600',
    },
    statusButtons: {
        flexDirection: 'row',
        gap: 8,
    },
    statusButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        backgroundColor: '#F3F4F6',
    },
    paidButton: {
        backgroundColor: '#059669',
    },
    statusButtonText: {
        fontSize: 13,
        fontWeight: '500',
        color: '#374151',
    },
    section: {
        backgroundColor: '#fff',
        margin: 16,
        marginBottom: 0,
        padding: 16,
        borderRadius: 12,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6B7280',
        marginBottom: 8,
        textTransform: 'uppercase',
    },
    clientName: {
        fontSize: 18,
        fontWeight: '600',
        color: '#111827',
    },
    clientDetail: {
        fontSize: 14,
        color: '#6B7280',
        marginTop: 4,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
    },
    infoLabel: {
        fontSize: 14,
        color: '#6B7280',
    },
    infoValue: {
        fontSize: 14,
        fontWeight: '500',
        color: '#111827',
    },
    lineItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    lineItemInfo: {
        flex: 1,
    },
    lineItemDesc: {
        fontSize: 15,
        fontWeight: '500',
        color: '#111827',
    },
    lineItemMeta: {
        fontSize: 13,
        color: '#6B7280',
        marginTop: 4,
    },
    lineItemAmount: {
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
    },
    totalSection: {
        backgroundColor: '#4F46E5',
        margin: 16,
        padding: 20,
        borderRadius: 12,
        alignItems: 'center',
    },
    totalLabel: {
        fontSize: 12,
        color: '#C7D2FE',
        marginBottom: 4,
    },
    totalAmount: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#fff',
    },
    actions: {
        flexDirection: 'row',
        padding: 16,
        paddingTop: 0,
        gap: 12,
    },
    actionButton: {
        flex: 1,
        backgroundColor: '#fff',
        padding: 14,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    actionButtonText: {
        fontSize: 15,
        fontWeight: '500',
        color: '#374151',
    },
    notes: {
        fontSize: 14,
        color: '#6B7280',
        lineHeight: 20,
    },
});
