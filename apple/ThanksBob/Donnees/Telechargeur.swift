import Foundation

enum PanneInstallation: Error { case place, fichier }

/// Télécharge une IA et reprend là où il s'était arrêté.
final class Telechargeur: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    private let arrivee: URL, reprise: URL, progres: @Sendable (Double) -> Void, debut: String?
    private var suite: CheckedContinuation<Void, Error>?
    private var echec: Error?

    private init(_ arrivee: URL, _ debut: String?, _ progres: @escaping @Sendable (Double) -> Void) {
        self.arrivee = arrivee
        self.debut = debut
        self.progres = progres
        reprise = arrivee.appendingPathExtension("reprise")
    }

    static func telecharger(_ url: URL, vers arrivee: URL, debut: String? = "GGUF", progres: @escaping @Sendable (Double) -> Void) async throws {
        let t = Telechargeur(arrivee, debut, progres)
        let session = URLSession(configuration: .default, delegate: t, delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        let tache = if let d = try? Data(contentsOf: t.reprise) { session.downloadTask(withResumeData: d) } else { session.downloadTask(with: url) }
        try? FileManager.default.removeItem(at: t.reprise)
        try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { t.suite = $0; tache.resume() }
        } onCancel: { tache.cancel { t.garder($0) } }
    }

    private func garder(_ d: Data?) { try? d?.write(to: reprise) }

    func urlSession(_ s: URLSession, downloadTask: URLSessionDownloadTask, didWriteData: Int64, totalBytesWritten n: Int64, totalBytesExpectedToWrite total: Int64) {
        if total > 0 { progres(Double(n) / Double(total)) }
    }

    func urlSession(_ s: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo place: URL) {
        do {
            let code = (downloadTask.response as? HTTPURLResponse)?.statusCode ?? 0
            let lu = try FileHandle(forReadingFrom: place).read(upToCount: 4)
            guard [200, 206].contains(code), debut == nil || lu == Data("GGUF".utf8) else { throw PanneInstallation.fichier }
            try? FileManager.default.removeItem(at: arrivee)
            try FileManager.default.moveItem(at: place, to: arrivee)
        } catch { echec = error }
    }

    func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError erreur: Error?) {
        if let d = (erreur as? URLError)?.downloadTaskResumeData { garder(d) }
        if let e = erreur ?? echec { suite?.resume(throwing: e) } else { suite?.resume() }
        suite = nil
    }
}
