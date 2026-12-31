/** An image or a sound held by the text itself. */
export const DATA_ADDRESS = /data:[\w.+-]+\/[^\s"')>]*/gi;
/** A shorter address can be read and parsed like any text. */
const MIN_LENGTH = 200;

/**
 * Puts short names in place of the files held by a text, and back. The files can weigh megabytes:
 * the Markdown parser would never end on them, and nobody could edit the text around.
 */
export class FileFolder {
    private addresses : string[] = [];
    private names = new Map<string, string>();

    fold(text : string){
        return text.replace(DATA_ADDRESS, (address) => address.length < MIN_LENGTH ? address : this.nameOf(address));
    }

    unfold(text : string){
        return text.replace(/fichier-joint-(\d+)/g, (name, number) => this.addresses[number - 1] ?? name);
    }

    private nameOf(address : string){
        let name = this.names.get(address);
        if(!name) this.names.set(address, name = `fichier-joint-${this.addresses.push(address)}`);
        return name;
    }
}

/** Shared by all the nodes edited since the page was opened, so that a name can be copied from one to another. */
export const editedFiles = new FileFolder();
