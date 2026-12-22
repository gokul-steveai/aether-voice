import { DocumentUploadDropzone } from '@/components/admin/DocumentUploadDropzone';
import { IndexedSourcesCard } from '@/components/admin/IndexedSourcesCard';
import { RagSearchSection } from '@/components/admin/RagSearchSection';
import { UrlIngestCard } from '@/components/admin/UrlIngestCard';
import { AlertBanner } from '@/components/ui/alert-banner';
import { useKnowledgeBase } from '@/hooks/useKnowledgeBase';

export default function KnowledgeBasePanel() {
  const {
    documents,
    searchResults,
    hasSearched,
    statusMsg,
    errorMsg,
    busy,
    loadingDocs,
    deletingSource,
    clearStatus,
    clearError,
    setError,
    refreshDocuments,
    uploadFile,
    ingestUrl,
    search,
    deleteDocument,
  } = useKnowledgeBase();

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6">
      <div className="mx-auto grid max-w-[var(--admin-max-width)] gap-5">
        <div>
          <h2 className="m-0 mb-1.5 text-xl font-semibold">
            Knowledge Base Management
          </h2>
          <p className="m-0 text-[13.5px] text-muted-foreground">
            Index documents or web pages into ChromaDB. Accessible exclusively
            to authenticated admins.
          </p>
        </div>

        {statusMsg && (
          <AlertBanner
            variant="success"
            message={statusMsg}
            onDismiss={clearStatus}
          />
        )}
        {errorMsg && (
          <AlertBanner
            variant="error"
            message={errorMsg}
            onDismiss={clearError}
          />
        )}

        <DocumentUploadDropzone
          busy={busy}
          onUpload={uploadFile}
          onValidationError={setError}
        />
        <UrlIngestCard busy={busy} onIngestUrl={ingestUrl} />
        <RagSearchSection
          busy={busy}
          hasSearched={hasSearched}
          results={searchResults}
          onSearch={search}
        />
        <IndexedSourcesCard
          documents={documents}
          loading={loadingDocs}
          busy={busy}
          deletingSource={deletingSource}
          onRefresh={refreshDocuments}
          onDelete={source => void deleteDocument(source)}
        />
      </div>
    </div>
  );
}
