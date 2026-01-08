import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    TextInput,
    RefreshControl,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/money';
import { Invoice, Client } from '@/types/database';

interface InvoiceWithClient extends Invoice {
    client: Client | null;
}

export default function InvoicesScreen() {
    const { user } = useAuth();
    const [invoices, setInvoices] = useState<InvoiceWithClient[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchInvoices = async () => {
        if (!user) return;

        let query = supabase
            .from('invoices')
            .select('*, client:clients(*)')
            .eq('user_id', user.id)
            .order('invoice_date', { ascending: false });

        if (searchQuery.trim()) {
            query = query.or(`invoice_number.ilike.%${searchQuery}%`);
        }

        const { data } = await query.limit(50);
        setInvoices((data as InvoiceWithClient[]) || []);
        setIsLoading(false);
    };

    useFocusEffect(
        useCallback(() => {
            fetchInvoices();
        }, [user, searchQuery])
    );

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchInvoices();
        setRefreshing(false);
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

    const renderInvoice = ({ item }: { item: InvoiceWithClient }) => {
        const statusStyle = getStatusStyle(item.status);
        return (
            <TouchableOpacity
                style={styles.invoiceItem}
                onPress={() => router.push(`/invoices/${item.id}`)}
            >
                <View style={styles.invoiceInfo}>
                    <Text style={styles.invoiceNumber}>{item.invoice_number}</Text>
                    <Text style={styles.clientName}>{item.client?.name || 'Unknown'}</Text>
                    <Text style={styles.invoiceDate}>
                        {new Date(item.invoice_date).toLocaleDateString()}
                    </Text>
                </View>
                <View style={styles.invoiceRight}>
                    <Text style={styles.invoiceAmount}>
                        {formatCurrency(item.total_cents, item.currency)}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.backgroundColor }]}>
                        <Text style={[styles.statusText, { color: statusStyle.color }]}>
                            {item.status}
                        </Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            {/* Search */}
            <View style={styles.searchContainer}>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search invoices..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
            </View>

            {/* List */}
            <FlatList
                data={invoices}
                renderItem={renderInvoice}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No invoices found</Text>
                    </View>
                }
            />

            {/* FAB */}
            <TouchableOpacity
                style={styles.fab}
                onPress={() => router.push('/invoices/new')}
            >
                <Text style={styles.fabText}>+</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    searchContainer: {
        padding: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    searchInput: {
        backgroundColor: '#F3F4F6',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    listContent: {
        padding: 16,
    },
    invoiceItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    invoiceInfo: {
        flex: 1,
    },
    invoiceNumber: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111827',
    },
    clientName: {
        fontSize: 14,
        color: '#6B7280',
        marginTop: 4,
    },
    invoiceDate: {
        fontSize: 13,
        color: '#9CA3AF',
        marginTop: 4,
    },
    invoiceRight: {
        alignItems: 'flex-end',
    },
    invoiceAmount: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111827',
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        marginTop: 8,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '500',
        textTransform: 'capitalize',
    },
    emptyState: {
        padding: 32,
        alignItems: 'center',
    },
    emptyText: {
        color: '#6B7280',
        fontSize: 14,
    },
    fab: {
        position: 'absolute',
        right: 16,
        bottom: 16,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#4F46E5',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#4F46E5',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    fabText: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '300',
    },
});
